// @ts-check

/* The checkers do not look inside shadow roots. That is a limit worth
   having only while it is said: a panel reading "nothing wrong" over a page
   built out of components had not read the page. */

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { withPage, SCRIPTS } = require("./support.js");

const READS_THE_PAGE = /** @type {const} */ ({
  nestCheck: "js-kraftyNestInformation",
  headingCheck: "js-kraftyHeadingInformation",
  markupCheck: "js-kraftyMarkupInformation",
  imageCheck: "js-kraftyImageInformation",
  leftoversCheck: "js-kraftyLeftoversInformation",
  landmarkCheck: "js-kraftyLandmarkInformation",
  tokenCheck: "js-kraftyTokenInformation",
  tabCheck: "js-kraftyTabInformation",
  targetCheck: "js-kraftyTargetInformation",
});

const HEAD = "js-kraftyHeadInformation";
const ALL = /** @type {(keyof typeof SCRIPTS)[]} */ ([
  "headCheck",
  ...Object.keys(READS_THE_PAGE),
]);

const COMPONENT = `<x-card></x-card><script>
  document.querySelector("x-card").attachShadow({ mode: "open" }).innerHTML =
    "<h1>Inside</h1><button>Inside</button>";
</script>`;

/**
 * What every panel says about shadow DOM, and what it found.
 *
 * @param {string} html
 * @param {(page: import("puppeteer").Page) => Promise<unknown>} [before]
 */
const panels = (html, before) =>
  withPage({ html, serve: "/" }, async (page) => {
    await before?.(page);

    for (const name of ALL) {
      await page.evaluate(SCRIPTS[name]);
    }
    await page.waitForSelector("#js-kraftyTokenInformation");
    await page.waitForSelector("#js-kraftyImageInformation");

    return page.evaluate((ids) => {
      /** @type {Record<string, { unseen: string[], findings: string[] }>} */
      const said = {};

      for (const id of ids) {
        const root = kraftyPanelRoot(document.getElementById(id));
        /** @param {string} selector */
        const texts = (selector) =>
          [...(root?.querySelectorAll(selector) ?? [])].map(
            (item) => item.textContent ?? ""
          );

        said[id] = {
          unseen: texts(".kraftyUnseen"),
          findings: texts(".kraftyCheck"),
        };
      }

      return said;
    }, [HEAD, ...Object.values(READS_THE_PAGE)]);
  });

test("content in shadow DOM", async (t) => {
  await t.test("every panel that reads the page says it was left out", async () => {
    const said = await panels(COMPONENT);

    for (const id of Object.values(READS_THE_PAGE)) {
      assert.deepStrictEqual(
        said[id].unseen,
        ["Not checked: the inside of 1 component (shadow DOM)."],
        id
      );
    }
    assert.deepStrictEqual(said[HEAD].unseen, [], "a head has no components");
  });

  await t.test("nothing is claimed absent from a page not all read", async () => {
    const said = await panels(COMPONENT);
    const expected = /** @type {const} */ ([
      [READS_THE_PAGE.tabCheck, "Nothing on this page can be reached"],
      [READS_THE_PAGE.headingCheck, "No headings on this page"],
      [READS_THE_PAGE.landmarkCheck, "No landmark regions"],
    ]);

    for (const [id, claim] of expected) {
      assert.ok(
        said[id].findings.some((text) =>
          text.startsWith(`Shadow DOM aside: ${claim}`)
        ),
        `${id}: ${said[id].findings.join(" / ")}`
      );
    }

    const partial = await panels(`<nav>x</nav><h2>Two</h2>${COMPONENT}`);

    assert.match(
      partial[READS_THE_PAGE.headingCheck].findings.join("\n"),
      /^Shadow DOM aside: .*level 1/im
    );
    assert.match(
      partial[READS_THE_PAGE.landmarkCheck].findings.join("\n"),
      /^Shadow DOM aside: No main landmark/m
    );
  });

  await t.test("says nothing on a page without any", async () => {
    /* All ten panels are open, and each one is a shadow host itself. */
    const said = await panels(`<p>Just words.</p>`);

    for (const [id, { unseen, findings }] of Object.entries(said)) {
      assert.deepStrictEqual(unseen, [], id);
      assert.ok(!findings.join().includes("Shadow DOM"), id);
    }
  });

  await t.test("a root that only passes its children through is not counted", async () => {
    const said = await panels(`<x-wrap><p>In the page</p></x-wrap><script>
      document.querySelector("x-wrap").attachShadow({ mode: "open" }).innerHTML =
        "<style>:host { display: block }</style> <slot></slot>";
    </script>`);

    assert.deepStrictEqual(said[READS_THE_PAGE.markupCheck].unseen, []);
  });

  await t.test("a closed root counts too", async () => {
    /* A page cannot see one. An extension can, through chrome.dom, which
       the stand-in for chrome here has to be given. */
    const said = await panels(`<x-a></x-a><x-b></x-b>`, (page) =>
      page.evaluate(() => {
        const closed = new Map();

        for (const host of document.querySelectorAll("x-a, x-b")) {
          const root = host.attachShadow({ mode: "closed" });
          root.innerHTML = "<button>Inside</button>";
          closed.set(host, root);
        }

        /** @type {any} */ (chrome).dom = {
          /** @param {HTMLElement} host */
          openOrClosedShadowRoot: (host) =>
            closed.get(host) ?? host.shadowRoot,
        };
      })
    );

    assert.deepStrictEqual(said[READS_THE_PAGE.markupCheck].unseen, [
      "Not checked: the inside of 2 components (shadow DOM).",
    ]);
  });

  await t.test("the review says so once", async () => {
    const popup = fs
      .readFileSync(
        path.join(__dirname, "..", "code", "popup", "popup.js"),
        "utf8"
      )
      .replace(/\r\n/g, "\n");
    const start = popup.indexOf("async function collectReview");
    const source = popup.slice(start, popup.indexOf("\n}\n", start) + 2);

    /** @param {string} html @returns {Promise<string>} */
    const review = (html) =>
      withPage(
        { html, checkers: ["markupCheck", "tabCheck"], serve: "/" },
        (page) =>
          page.evaluate(
            (body) =>
              new Function(
                `${body}; return collectReview([
                  { id: "js-kraftyMarkupInformation", title: "Markup Check" },
                  { id: "js-kraftyTabInformation", title: "Tab Check" },
                ]);`
              )(),
            source
          )
      );

    const said = await review(COMPONENT);

    assert.strictEqual(said.split("Not checked:").length - 1, 1, said);
    assert.ok(
      said.indexOf("Not checked:") < said.indexOf("Markup Check"),
      "it covers every checker below, so it comes before them"
    );
    assert.doesNotMatch(await review(`<p>Words</p>`), /Not checked:/);
  });
});
