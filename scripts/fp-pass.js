// @ts-check

/* A real-use pass: open busy public pages, run every checker that reports,
   and print the review the popup would copy. Read it for findings that are
   wrong. Not part of npm test - network and third-party markup change
   underfoot, and nothing here can pass or fail.

     node scripts/fp-pass.js                 the spread below
     node scripts/fp-pass.js https://a.test  these pages instead
     node scripts/fp-pass.js --full          every row, not the first few

   The checkers come from the table the popup uses and the text from the
   popup's own function, so a checker added there is run here. The list used
   to be kept by hand, and two checkers were missing from it. */

const fs = require("node:fs");
const path = require("node:path");
const puppeteer = require("puppeteer");

const code = path.join(__dirname, "..", "code");

/** @param {string[]} parts */
const read = (...parts) =>
  fs.readFileSync(path.join(code, ...parts), "utf8").replace(/\r\n/g, "\n");

require("../code/checkers.js");

/* Different kinds of page rather than many of one: the mistakes found so far
   each came from a kind that had not been tried. */
const SITES = [
  /* Reference and prose */
  "https://ja.wikipedia.org/wiki/HTML",
  "https://developer.mozilla.org/ja/docs/Web/HTML",
  /* Company and personal sites */
  "https://www.brainpad.co.jp/",
  "https://timetechnologies.ltd/",
  "https://takeshisakuma.github.io/",
  /* Public sector, built with accessibility in mind */
  "https://www.digital.go.jp/",
  "https://www.gov.uk/",
  /* Portals and news */
  "https://www.yahoo.co.jp/",
  "https://www.bbc.com/",
  /* Shops */
  "https://www.rakuten.co.jp/",
  "https://www.amazon.co.jp/",
  /* Pictures */
  "https://www.gettyimages.co.jp/",
  /* Built by script, and out of components */
  "https://react.dev/",
  "https://github.com/",
  "https://www.youtube.com/",
];

/* Pages at a time. One each would take several minutes, and all at once
   makes a page slow enough to change what is on it. */
const AT_ONCE = 4;

/* Long enough for a page to build itself. Waiting for the network to go
   quiet never ends on a page that polls. */
const SETTLE = 4000;

const ROWS = 12;

const popup = read("popup", "popup.js");
const reviewStart = popup.indexOf("async function collectReview");
const reviewEnd = popup.indexOf("\n}\n", reviewStart);

if (reviewStart === -1 || reviewEnd === -1) {
  throw new Error("collectReview is not in popup.js");
}

const collectReview = popup.slice(reviewStart, reviewEnd + 2);
const reporting = kraftyCheckers.filter((checker) => checker.panelId);

/* chrome.i18n, which a plain page does not have. */
const i18n = `globalThis.chrome = { i18n: { getMessage(key, values = []) {
  const entry = (${read("_locales", "en", "messages.json")})[key];
  if (!entry) return "";
  let text = entry.message;
  for (const [name, spec] of Object.entries(entry.placeholders ?? {})) {
    text = text.split("$" + name + "$")
      .join([].concat(values)[Number(spec.content.slice(1)) - 1] ?? "");
  }
  return text;
} } };`;

/**
 * @param {import("puppeteer").Browser} browser
 * @param {string} url
 * @returns {Promise<string>}
 */
async function reviewOf(browser, url) {
  const page = await browser.newPage();

  try {
    await page.setViewport({ width: 1280, height: 900 });
    /* An extension is not held to the page's own policy. */
    await page.setBypassCSP(true);

    const response = await page.goto(url, {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });
    await new Promise((resolve) => setTimeout(resolve, SETTLE));
    await page.addStyleTag({ content: read("content.css") });

    /* A world of its own, as an extension has: a page that replaces a
       built-in would otherwise break a checker here and nowhere else. */
    const client = await page.createCDPSession();
    const { frameTree } = await client.send("Page.getFrameTree");
    const { executionContextId } = await client.send(
      "Page.createIsolatedWorld",
      { frameId: frameTree.frame.id }
    );

    /** @param {string} expression */
    const run = async (expression) => {
      const { result, exceptionDetails } = await client.send(
        "Runtime.evaluate",
        {
          contextId: executionContextId,
          expression,
          awaitPromise: true,
          returnByValue: true,
        }
      );

      if (exceptionDetails) {
        throw new Error(
          exceptionDetails.exception?.description ?? exceptionDetails.text
        );
      }
      return result.value;
    };

    const size = await run("document.querySelectorAll('*').length");

    await run(i18n);
    for (const file of ["i18n.js", "panelCss.js", "panel.js"]) {
      await run(read("js", file));
    }

    /** @type {string[]} */
    const broken = [];

    for (const checker of reporting) {
      try {
        await run(read(checker.file));
      } catch (error) {
        broken.push(`${checker.command} threw: ${error}`);
      }
    }

    await run("globalThis.kraftyAltCensusOnly = true");
    await run(read("js", "altCheck.js"));

    const panels = reporting.map(({ panelId, command }) => ({
      id: panelId,
      title: command,
    }));
    const review = await run(
      `(${collectReview})(${JSON.stringify(panels)}, 15000)`
    );

    /* A site that turns robots away answers with a short page of its own,
       which would read as a clean one. The status and the size give it
       away. */
    return [`HTTP ${response?.status()}, ${size} elements`, ...broken, review].join(
      "\n"
    );
  } finally {
    await page.close().catch(() => {});
  }
}

/**
 * Keep the findings and the first few rows of each run of them.
 *
 * @param {string} review
 */
function shorten(review) {
  /** @type {string[]} */
  const kept = [];
  let rows = 0;

  const closeRun = () => {
    if (rows > ROWS) {
      kept.push(`  … ${rows - ROWS} more`);
    }
    rows = 0;
  };

  for (const line of review.split("\n")) {
    if (!line.startsWith("  - ")) {
      closeRun();
      kept.push(line);
      continue;
    }

    rows += 1;

    if (rows <= ROWS) {
      kept.push(line.length > 200 ? `${line.slice(0, 200)}…` : line);
    }
  }
  closeRun();

  return kept.join("\n");
}

async function main() {
  const args = process.argv.slice(2);
  const full = args.includes("--full");
  const chosen = args.filter((arg) => !arg.startsWith("--"));
  const urls = chosen.length > 0 ? chosen : SITES;

  const browser = await puppeteer.launch({ channel: "chrome" });
  const waiting = [...urls];

  const work = async () => {
    for (let url = waiting.shift(); url; url = waiting.shift()) {
      let text;

      try {
        const review = await reviewOf(browser, url);
        text = full ? review : shorten(review);
      } catch (error) {
        text = `ERROR: ${error instanceof Error ? error.message : error}`;
      }

      /* One write per page, so pages read side by side do not mix. */
      console.log(`\n=== ${url} ===\n${text}`);
    }
  };

  try {
    await Promise.all(Array.from({ length: AT_ONCE }, work));
  } finally {
    await browser.close().catch(() => {});
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
