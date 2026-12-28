// @ts-check

/* The tab checker draws the order Tab walks. It does not compare that order
   to where things sit on the page, and it does not repeat the positive
   tabindex finding the markup checker already makes. */

const { test } = require("node:test");
const assert = require("node:assert");
const { withPage, SCRIPTS } = require("./support.js");

/**
 * @param {string} html
 */
async function check(html) {
  return withPage({ html, checkers: ["tabCheck"] }, async (page) =>
    page.evaluate(() => {
      const panel = document.getElementById("js-kraftyTabInformation");
      const root = kraftyPanelRoot(panel);

      return {
        findings: [...(root?.querySelectorAll(".kraftyCheck") ?? [])].map(
          (item) => item.textContent ?? ""
        ),
        rows: [...(root?.querySelectorAll(".kraftyOutlineItem") ?? [])].map(
          (item) => item.textContent ?? ""
        ),
      };
    })
  );
}

test("tab checker", async (t) => {
  await t.test("lists focusable controls in tab order", async () => {
    const result = await check(`
      <button>Second</button>
      <a href="#a">Third</a>
      <button tabindex="2">Later</button>
      <button tabindex="1">Before</button>
      <button tabindex="-1">Skip</button>
      <button disabled>No</button>
      <div style="display:none"><button>Hidden</button></div>
    `);

    assert.deepStrictEqual(result.findings, []);
    assert.deepStrictEqual(result.rows.map((row) => row.replace(/\s+/g, "")), [
      "buttonBeforetabindex=1",
      "buttonLatertabindex=2",
      "buttonSecond",
      "aThird",
    ]);
  });

  await t.test("names a field by its label", async () => {
    const result = await check(`
      <label for="email">Email address</label>
      <input id="email" type="email">
    `);

    assert.strictEqual(result.rows.length, 1);
    assert.match(result.rows[0], /input email/);
    assert.match(result.rows[0], /Email address/);
  });

  await t.test("does not read a stylesheet out as a name", async () => {
    const result = await check(
      `<a href="/x"><svg width="9" height="9"><style>.st0{fill:#fff}</style></svg></a>`
    );

    assert.deepStrictEqual(result.rows, ["a(no name)"]);
  });

  /* Compared with Chrome pressing Tab, not with a list written by hand:
     which radio in a group takes the stop is the browser's rule. */
  const RADIOS = {
    "a group with one checked": `
      <input type="radio" name="g" data-n="a">
      <input type="radio" name="g" data-n="b" checked>
      <input type="radio" name="g" data-n="c">`,
    "a group with none checked": `
      <input type="radio" name="g" data-n="a">
      <input type="radio" name="g" data-n="b">`,
    "a group split by another control": `
      <input type="radio" name="g" data-n="a">
      <button data-n="b">Between</button>
      <input type="radio" name="g" data-n="c">`,
    "radios with no name": `
      <input type="radio" data-n="a" checked>
      <input type="radio" data-n="b">`,
    "one name in two forms": `
      <form><input type="radio" name="g" data-n="a" checked></form>
      <form><input type="radio" name="g" data-n="b">
            <input type="radio" name="g" data-n="c"></form>`,
    "a checked radio that is disabled": `
      <input type="radio" name="g" data-n="a" checked disabled>
      <input type="radio" name="g" data-n="b">`,
    "a checked radio that is hidden": `
      <input type="radio" name="g" data-n="a" checked style="display:none">
      <input type="radio" name="g" data-n="b">`,
  };

  for (const [what, html] of Object.entries(RADIOS)) {
    await t.test(`stops where Tab does: ${what}`, async () => {
      const { listed, walked } = await withPage(
        {
          html: `<button data-n="first">First</button>${html}<button data-n="last">Last</button>
                 <script>
                   for (const e of document.querySelectorAll("[data-n]"))
                     e.setAttribute("aria-label", e.dataset.n);
                 </script>`,
          checkers: ["tabCheck"],
        },
        async (page) => {
          const listed = await page.evaluate(() =>
            [
              ...(kraftyPanelRoot(
                document.getElementById("js-kraftyTabInformation")
              )?.querySelectorAll(".kraftyOutlineItem > span") ?? []),
            ].map((item) => item.textContent ?? "")
          );

          await page.evaluate(SCRIPTS.tabCheck);
          await page.focus('[data-n="first"]');

          const walked = ["first"];

          while (walked.at(-1) !== "last" && walked.length < 10) {
            await page.keyboard.press("Tab");
            walked.push(
              await page.evaluate(
                () => document.activeElement?.getAttribute("data-n") ?? "?"
              )
            );
          }

          return { listed, walked };
        }
      );

      assert.strictEqual(walked.at(-1), "last");
      assert.deepStrictEqual(listed, walked);
    });
  }

  await t.test("says when nothing is reachable", async () => {
    const result = await check(`<p>Just words.</p>`);

    assert.strictEqual(result.rows.length, 0);
    assert.match(result.findings[0], /Nothing on this page can be reached/);
  });

  await t.test("leaves nothing behind when toggled off", async () => {
    const after = await withPage(
      { html: `<button>Go</button>`, checkers: ["tabCheck"] },
      async (page) => {
        await page.evaluate(SCRIPTS.tabCheck);

        return page.evaluate(() => ({
          panel: document.getElementById("js-kraftyTabInformation") !== null,
          bodyClass: document.body.classList.contains("kraftyTabChecker"),
        }));
      }
    );

    assert.strictEqual(after.panel, false);
    assert.strictEqual(after.bodyClass, false);
  });
});
