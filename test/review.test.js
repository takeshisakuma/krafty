// @ts-check

/* The popup's review button: run the checkers that report, and put what
   their panels say in one block.

   The constraint worth testing is what it must NOT do. A total - "12
   issues" - reads as a verdict on the whole page including the parts
   nothing looked at, which is the single score the roadmap refuses under
   "A single score - deliberately not". Each checker names itself and says
   what it found, which claims exactly as much as the panels do. */

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { withPage, serveHeld, SCRIPTS } = require("./support.js");

/* The real function out of the real file, so this cannot pass against a
   copy that has drifted from what the popup ships. */
const popup = fs
  .readFileSync(path.join(__dirname, "..", "code", "popup", "popup.js"), "utf8")
  /* Checked out with CRLF on Windows, and the brace this looks for is at the
     start of a line. */
  .replace(/\r\n/g, "\n");

const start = popup.indexOf("async function collectReview");
const end = popup.indexOf("\n}\n", start);

const collectReview = popup.slice(start, end + 2);

assert.ok(start !== -1 && end !== -1, "collectReview is not in popup.js");

const PANELS = [
  { id: "js-kraftyHeadInformation", title: "Head Check" },
  { id: "js-kraftyNestInformation", title: "Nest Check" },
  { id: "js-kraftyMarkupInformation", title: "Markup Check" },
];

const IMAGE_PANEL = {
  id: "js-kraftyImageInformation",
  title: "Image Check",
};

/**
 * An SVG data URL carries its own intrinsic size, so naturalWidth is known
 * without shipping fixture files around.
 *
 * @param {number} width
 * @param {number} height
 */
const imageSource = (width, height) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#ccc"/></svg>`
  )}`;

test("the review the popup copies", async (t) => {
  /** @type {string} */
  const review = await withPage(
    {
      html: `<h1>Delivery</h1>
             <ul><div>wrong</div></ul>
             <p id="dup"></p><p id="dup"></p>`,
      checkers: ["nestCheck", "markupCheck"],
      serve: "/",
    },
    async (page) => {
      await page.evaluate(() => {
        document.head.insertAdjacentHTML(
          "beforeend",
          `<title>Delivery</title>`
        );
      });

      await page.evaluate(SCRIPTS.headCheck);

      return page.evaluate(
        ([source, panels]) =>
          new Function(`${source}; return collectReview(${JSON.stringify(
            panels
          )});`)(),
        /** @type {[string, typeof PANELS]} */ ([collectReview, PANELS])
      );
    }
  );

  await t.test("leads with the address and the title", () => {
    const [first, second] = review.split("\n");

    assert.match(first, /^https?:\/\//);
    assert.strictEqual(second, "Delivery");
  });

  await t.test("names every checker that reported", () => {
    for (const { title } of PANELS) {
      assert.ok(review.includes(title), `${title} is missing from the review`);
    }
  });

  await t.test("carries what the panels said", () => {
    assert.match(review, /ul > div/, "the nest breakdown belongs in it");
    assert.match(review, /#dup/, "so does the duplicated id");
    assert.match(review, /No description/, "and the head checker's findings");
  });

  await t.test("says what each checker checked, not what the page scored", () => {
    /* The line to hold, expressed as a shape rather than a wording: at the
       top level there are checker names and nothing else. Every count is
       indented beneath the checker that arrived at it and is that
       checker's claim. A page total would have to sit unindented, owned by
       nobody, covering the parts nothing looked at. */
    const unowned = review
      .split("\n")
      .slice(2)
      .filter((line) => line !== "" && !line.startsWith("  "))
      .filter((line) => !PANELS.some(({ title }) => title === line));

    assert.deepStrictEqual(
      unowned,
      [],
      "a line at the top level belongs to no checker and claims more than any of them"
    );

    /* And every heading is answered. A checker named with nothing under it
       would read as a clean bill of health it never gave. */
    const lines = review.split("\n");

    for (const { title } of PANELS) {
      const at = lines.indexOf(title);

      assert.ok(at !== -1, `${title} is missing`);
      assert.ok(
        (lines[at + 1] ?? "").startsWith("  "),
        `${title} says nothing, which reads as a verdict it did not give`
      );
    }
  });
});

test("the review includes image detail rows", async () => {
  /* Oversized rows live in .kraftyImageList, not .kraftyPanelList. The review
     used to copy only the latter, so a pasted report named Image Check and
     then dropped the filenames. */
  const review = await withPage(
    {
      html: `<img src="${imageSource(800, 600)}" width="100" height="75" alt="">`,
      checkers: [],
      width: 1280,
      height: 900,
      serve: "/",
    },
    async (page) => {
      await page.waitForFunction(() =>
        [...document.images].every((image) => image.complete)
      );
      await page.evaluate(SCRIPTS.imageCheck);
      await page.waitForSelector("#js-kraftyImageInformation");

      return page.evaluate(
        ([source, panels]) =>
          new Function(`${source}; return collectReview(${JSON.stringify(
            panels
          )});`)(),
        /** @type {[string, typeof IMAGE_PANEL[]]} */ ([
          collectReview,
          [IMAGE_PANEL],
        ])
      );
    }
  );

  assert.ok(review.includes(IMAGE_PANEL.title), "Image Check is named");
  assert.match(
    review,
    /800\s*[×x]\s*600/,
    `oversized measurement belongs in the review, got:\n${review}`
  );
});

const OUTLINE_PANELS = [
  { id: "js-kraftyHeadingInformation", title: "Heading Check" },
  { id: "js-kraftyLandmarkInformation", title: "Landmark Check" },
];

test("the review includes heading and landmark outlines", async () => {
  /* Outlines live in .kraftyOutline, not .kraftyPanelList. Without them the
     pasted report names the checker and drops the map that is half of what
     those panels show. */
  const review = await withPage(
    {
      html: `<header>Logo</header>
             <nav aria-label="Primary">links</nav>
             <main>
               <h1>Delivery</h1>
               <h2>Section</h2>
             </main>
             <footer>fine print</footer>`,
      checkers: ["headingCheck", "landmarkCheck"],
      serve: "/",
    },
    async (page) =>
      page.evaluate(
        ([source, panels]) =>
          new Function(`${source}; return collectReview(${JSON.stringify(
            panels
          )});`)(),
        /** @type {[string, typeof OUTLINE_PANELS]} */ ([
          collectReview,
          OUTLINE_PANELS,
        ])
      )
  );

  assert.ok(review.includes("Heading Check"), "Heading Check is named");
  assert.ok(review.includes("Landmark Check"), "Landmark Check is named");
  assert.match(
    review,
    /h1\s*Delivery/,
    `heading outline belongs in it, got:\n${review}`
  );
  assert.match(
    review,
    /^  - {3}h2 Section$/m,
    `heading indent is kept in the paste, got:\n${review}`
  );
  assert.match(
    review,
    /main/,
    `landmark outline belongs in it, got:\n${review}`
  );
  assert.match(
    review,
    /navigation/,
    `landmark roles belong in it, got:\n${review}`
  );
});

test("the review includes alt counts and does not label the page", async () => {
  /* Alt has no panel, so the paste used to omit it. The counts are the
     images its labels would cover — a hidden one is in neither — and asking
     for them must not draw the labels. */
  const review = await withPage(
    {
      html: `<img src="${imageSource(40, 40)}" alt="cat" width="40" height="40">
             <img src="${imageSource(40, 40)}" alt="" width="40" height="40">
             <img src="${imageSource(40, 40)}" width="40" height="40">
             <img src="${imageSource(40, 40)}" width="40" height="40" style="display:none">`,
      checkers: [],
      width: 1280,
      height: 900,
    },
    async (page) => {
      await page.waitForFunction(() =>
        [...document.images].every((image) => image.complete)
      );
      await page.evaluate(() => {
        globalThis.kraftyAltCensusOnly = true;
      });
      await page.evaluate(SCRIPTS.altCheck);
      await page.evaluate(() => {
        globalThis.kraftyAltCensusOnly = false;
      });

      const labels = await page.evaluate(
        () => document.querySelectorAll(".kraftyAltContent").length
      );
      assert.strictEqual(labels, 0, "the review must not draw alt labels");

      return page.evaluate(
        ([source]) =>
          new Function(`${source}; return collectReview([]);`)(),
        /** @type {[string]} */ ([collectReview])
      );
    }
  );

  assert.match(review, /^alt Check$/m, `alt Check is named, got:\n${review}`);
  assert.match(review, /^ {2}- 1 image with no alt$/m);
  assert.match(review, /^ {2}- 1 image marked decorative$/m);
  assert.match(review, /^ {2}- 1 image with alt text$/m);

  const altAt = review.split("\n").indexOf("alt Check");
  const under = review.split("\n").slice(altAt + 1, altAt + 4);

  for (const line of under) {
    assert.ok(line.startsWith("  - "), "the counts belong to alt Check");
  }
});

test("a page with no images adds no alt heading", async () => {
  const review = await withPage(
    { html: "<p>No pictures</p>", checkers: [] },
    async (page) => {
      await page.evaluate(() => {
        globalThis.kraftyAltCensusOnly = true;
      });
      await page.evaluate(SCRIPTS.altCheck);

      return page.evaluate(
        ([source]) =>
          new Function(`${source}; return collectReview([]);`)(),
        /** @type {[string]} */ ([collectReview])
      );
    }
  );

  assert.ok(
    !review.includes("alt Check"),
    `no images is not a verdict, got:\n${review}`
  );
});

test("counting alts leaves labels that are already up", async () => {
  const counted = await withPage(
    {
      html: `<img src="${imageSource(40, 40)}" alt="cat" width="40" height="40">
             <img src="${imageSource(40, 40)}" alt="" width="40" height="40">
             <img src="${imageSource(40, 40)}" width="40" height="40">
             <img src="${imageSource(40, 40)}" width="40" height="40" style="display:none">`,
      checkers: ["altCheck"],
      width: 1280,
      height: 900,
    },
    async (page) => {
      await page.waitForFunction(() =>
        [...document.images].every((image) => image.complete)
      );

      await page.evaluate(() => {
        globalThis.kraftyAltCensusOnly = true;
      });
      await page.evaluate(SCRIPTS.altCheck);
      await page.evaluate(() => {
        globalThis.kraftyAltCensusOnly = false;
      });

      return page.evaluate(() => {
        const labels = [...document.querySelectorAll(".kraftyAltContent")];
        const census = kraftyAltCensus?.();

        if (!census) {
          throw new Error("alt census was not defined");
        }

        return {
          on: document.body.classList.contains("kraftyAltChecker"),
          labels: labels.length,
          missing: labels.filter((label) =>
            label.classList.contains("kraftyAltMissing")
          ).length,
          empty: labels.filter((label) =>
            label.classList.contains("kraftyAltEmpty")
          ).length,
          present: labels.filter(
            (label) =>
              !label.classList.contains("kraftyAltMissing") &&
              !label.classList.contains("kraftyAltEmpty")
          ).length,
          census,
        };
      });
    }
  );

  assert.strictEqual(counted.on, true, "counting must not toggle the checker off");
  assert.strictEqual(counted.labels, 3, "a hidden image is not labelled");
  assert.deepStrictEqual(
    {
      missing: counted.census.missing,
      empty: counted.census.empty,
      present: counted.census.present,
    },
    {
      missing: counted.missing,
      empty: counted.empty,
      present: counted.present,
    },
    "the paste counts the images the labels cover"
  );
  assert.strictEqual(counted.census.missing, 1);
  assert.strictEqual(counted.census.empty, 1);
  assert.strictEqual(counted.census.present, 1);
});

test("the review reads as lines, not as run-together labels", async () => {
  const PANELS_HERE = [
    { id: "js-kraftyMarkupInformation", title: "Markup Check" },
    { id: "js-kraftyImageInformation", title: "Image Check" },
    { id: "js-kraftyHeadingInformation", title: "Heading Check" },
    { id: "js-kraftyTabInformation", title: "Tab Check" },
  ];

  const review = await withPage(
    {
      html: `<style>img { width: 50px; height: 50px; }</style>
             <h1>Title</h1><h2 style="display:none">Gone</h2>
             <p id="dup"></p><p id="dup"></p>
             <a href="/in">Sign in</a>
             <img src="/never.png" alt="x">`,
      checkers: ["markupCheck", "headingCheck", "tabCheck", "imageCheck"],
      serve: "/",
    },
    async (page) => {
      await page.waitForSelector("#js-kraftyImageInformation");

      return page.evaluate(
        ([source, panels]) =>
          new Function(
            `${source}; return collectReview(${JSON.stringify(panels)});`
          )(),
        /** @type {[string, typeof PANELS_HERE]} */ ([
          collectReview,
          PANELS_HERE,
        ])
      );
    }
  );

  assert.match(review, /^ {2}- h1 Title$/m);
  assert.match(review, /^ {2}- #dup × 2$/m);
  assert.match(review, /^ {2}- a Sign in$/m);
  assert.match(review, /^ {2}- never\.png$/m, "the copy button is not text");

  /* What a panel says it left out belongs in the copy as much as what it
     found. When it scanned does not: the paste is of now. */
  assert.match(review, /^ {2}1 image could not be measured/m);
  assert.match(review, /^ {2}1 heading is hidden from everyone/m);
  assert.doesNotMatch(review, /Scanned/);
});

/* Getty Images' front page has some seventy icons with no name, drawn from
   a handful of classes, and a ticket got a line for each. */
test("the review puts identical rows on one line", async () => {
  const PANELS_HERE = [
    { id: "js-kraftyMarkupInformation", title: "Markup Check" },
    { id: "js-kraftyTabInformation", title: "Tab Check" },
  ];
  const icon = (/** @type {string} */ name) =>
    `<p><svg class="${name}"><path d=""/></svg></p>`;

  const { review, rows } = await withPage(
    {
      html: `${icon("star")}${icon("heart")}${icon("star")}${icon("star")}
             <a href="/buy"><svg class="star"><path d=""/></svg></a>
             <p id="dup"></p><p id="dup"></p>
             <button>More</button><button>More</button>`,
      checkers: ["markupCheck", "tabCheck"],
      serve: "/",
    },
    async (page) =>
      page.evaluate(
        async ([source, panels]) => ({
          review: await new Function(
            `${source}; return collectReview(${JSON.stringify(panels)});`
          )(),
          rows: [
            ...(kraftyPanelRoot(
              document.getElementById("js-kraftyMarkupInformation")
            )?.querySelectorAll(".kraftyPanelList li") ?? []),
          ].filter((row) => /svg\.star$/.test(row.textContent ?? "")).length,
        }),
        /** @type {[string, typeof PANELS_HERE]} */ ([
          collectReview,
          PANELS_HERE,
        ])
      )
  );

  const lines = review.split("\n");
  const count = (/** @type {string} */ line) =>
    lines.filter((/** @type {string} */ one) => one === line).length;

  assert.strictEqual(count("  - svg.star × 3"), 1, review);
  assert.strictEqual(count("  - svg.heart"), 1, "one of a kind has no count");
  assert.ok(
    lines.indexOf("  - svg.star × 3") < lines.indexOf("  - svg.heart"),
    "a line stays where the first of them was"
  );
  assert.strictEqual(
    lines.filter((/** @type {string} */ one) => /svg.*unnamed/.test(one)).length,
    1,
    "the same icon with a different fault is a different line"
  );
  assert.strictEqual(count("  - #dup × 2"), 1, "a row's own count is left as is");

  /* A sequence, where each stop is a stop. */
  assert.strictEqual(count("  - button More"), 2);

  /* On the page each row points at its own element, so none is folded. */
  assert.strictEqual(rows, 3);
});

/* Three checkers are not done when their script returns: the token audit
   waits for the fonts, the image checker for each background's size, the
   head checker for the og:image. A review read before then left them out
   and said nothing about it, which reads as nothing found. */
test("the review waits for what is still loading", async (t) => {
  const LATE_PANELS = [
    { id: "js-kraftyHeadInformation", title: "Head Check" },
    { id: "js-kraftyTokenInformation", title: "Token Check" },
    { id: "js-kraftyImageInformation", title: "Image Check" },
  ];

  /**
   * @param {{ limit: number, release: boolean }} options
   * @returns {Promise<string>}
   */
  const reviewWhileLoading = async ({ limit, release }) => {
    const held = await serveHeld();

    try {
      return await withPage(
        {
          html: `<h1 style="font-family: Held, serif">Hello</h1>`,
          serve: "/",
        },
        async (page) => {
          await page.evaluate((url) => {
            const meta = document.createElement("meta");
            meta.setAttribute("property", "og:image");
            meta.content = `${url}/og.png`;
            document.head.appendChild(meta);

            /* These two after load, or the page itself would never finish. */
            const face = document.createElement("style");
            face.textContent = `@font-face { font-family: Held; src: url(${url}/f.woff2); }`;
            document.head.appendChild(face);

            const hero = document.createElement("div");
            hero.style.cssText = `width:300px;height:100px;background-image:url(${url}/bg.png)`;
            document.body.appendChild(hero);
            /* Layout is what asks for the font. */
            document.body.getBoundingClientRect();
          }, held.url);

          for (const name of /** @type {const} */ ([
            "headCheck",
            "tokenCheck",
            "imageCheck",
          ])) {
            await page.evaluate(SCRIPTS[name]);
          }

          const reading = page.evaluate(
            ([source, panels, wait]) =>
              new Function(
                `${source}; return collectReview(${JSON.stringify(panels)}, ${wait});`
              )(),
            /** @type {[string, typeof LATE_PANELS, number]} */ ([
              collectReview,
              LATE_PANELS,
              limit,
            ])
          );

          if (release) {
            held.release();
          }

          return await reading;
        }
      );
    } finally {
      held.close();
    }
  };

  await t.test("carries findings that arrive late", async () => {
    const review = await reviewWhileLoading({ limit: 20000, release: true });

    assert.match(review, /og:image could not be loaded/);
    assert.match(review, /Token Check\n  .+/);
    assert.match(review, /1 font stack may be falling back/);
    assert.match(review, /Image Check\n  .+/);
    assert.doesNotMatch(review, /Not finished/);
  });

  await t.test("names a checker that did not finish in time", async () => {
    const review = await reviewWhileLoading({ limit: 300, release: false });

    for (const { title } of LATE_PANELS) {
      assert.match(
        review,
        new RegExp(`${title}\\n  Not finished`),
        `${title} was cut short and the review does not say so`
      );
    }
    assert.match(review, /No description/, "what was already found stays in");
  });
});
