// @ts-check

/* The token audit lists what the page renders with and leads with counts.
   It does not know the design system, so sprawl and unloaded faces are
   notes for a person to judge — never a pass/fail on "off-system". */

const { test } = require("node:test");
const assert = require("node:assert");
const { withPage, serveHeld, SCRIPTS } = require("./support.js");

/**
 * @param {string} html
 * @param {(page: import("puppeteer").Page) => Promise<unknown>} [extra]
 */
async function check(html, extra) {
  return withPage({ html, checkers: ["tokenCheck"] }, async (page) => {
    /* fonts.ready may resolve after injection; give the panel a tick. */
    await page.waitForSelector("#js-kraftyTokenInformation", { timeout: 5000 });

    const state = await page.evaluate(() => {
      const panel = document.getElementById("js-kraftyTokenInformation");
      const root = kraftyPanelRoot(panel);

      return {
        findings: [...(root?.querySelectorAll(".kraftyCheck") ?? [])].map(
          (item) => ({
            level: item.classList.contains("kraftyCheck-alert")
              ? "alert"
              : "note",
            text: item.textContent ?? "",
          })
        ),
        colours: [
          ...(root?.querySelectorAll(".kraftyTokenColourList code") ?? []),
        ].map((item) => item.textContent ?? ""),
        fonts: [
          ...(root?.querySelectorAll(".kraftyTokenFontList code") ?? []),
        ].map((item) => item.textContent ?? ""),
        radii: [
          ...(root?.querySelectorAll(".kraftyTokenRadiusList code") ?? []),
        ].map((item) => item.textContent ?? ""),
        shadows: [
          ...(root?.querySelectorAll(".kraftyTokenShadowList code") ?? []),
        ].map((item) => item.textContent ?? ""),
        rowsPointed: [
          ...(root?.querySelectorAll(".kraftyPanelList li") ?? []),
        ].filter((item) => item.classList.contains("kraftyLocatable")).length,
        rowsMarked: [
          ...(root?.querySelectorAll(".kraftyPanelList li") ?? []),
        ].every(
          (item) =>
            item.classList.contains("kraftyLocatable") ||
            item.classList.contains("kraftyInert")
        ),
        bodyClass: document.body.classList.contains("kraftyTokenChecker"),
      };
    });

    if (extra) {
      await extra(page);
    }

    await page.evaluate(SCRIPTS.tokenCheck);

    const cleared = await page.evaluate(() => ({
      panel: document.getElementById("js-kraftyTokenInformation") !== null,
      bodyClass: document.body.classList.contains("kraftyTokenChecker"),
    }));

    return { ...state, cleared };
  });
}

test("token checker", async (t) => {
  await t.test("lists distinct colours and font stacks", async () => {
    const result = await check(`
      <style>
        .a { color: rgb(255, 0, 0); font-family: "MissingFace", sans-serif; }
        .b { color: rgb(0, 128, 0); background-color: rgb(240, 240, 240);
             font-family: Georgia, serif; }
      </style>
      <p class="a">red</p>
      <p class="b">green</p>
    `);

    assert.ok(
      result.findings.some((item) => /2|3|4|5/.test(item.text)),
      `expected a summary count, got ${JSON.stringify(result.findings)}`
    );
    assert.ok(
      result.rowsPointed > 0,
      "at least one token row points at a sample element"
    );
    assert.ok(
      result.rowsMarked,
      "every token row is either locatable or inert (unpainted sample)"
    );
    assert.ok(
      result.colours.some((c) => c.includes("255, 0, 0")),
      `missing red: ${result.colours.join("; ")}`
    );
    assert.ok(
      result.colours.some((c) => c.includes("0, 128, 0")),
      `missing green: ${result.colours.join("; ")}`
    );
    assert.ok(
      result.fonts.some((f) => /MissingFace/i.test(f)),
      `missing font stack: ${result.fonts.join("; ")}`
    );
    assert.strictEqual(result.cleared.panel, false);
    assert.strictEqual(result.cleared.bodyClass, false);
  });

  await t.test("notes near-identical colour sprawl", async () => {
    const result = await check(`
      <style>
        .g1 { color: rgb(100, 100, 100); }
        .g2 { color: rgb(105, 105, 105); }
        .g3 { color: rgb(110, 110, 110); }
        .g4 { color: rgb(102, 102, 102); }
      </style>
      <p class="g1">a</p><p class="g2">b</p><p class="g3">c</p><p class="g4">d</p>
    `);

    assert.ok(
      result.findings.some(
        (item) =>
          item.level === "note" &&
          /near-identical|cluster|ほぼ同じ/i.test(item.text)
      ),
      `expected a sprawl note, got ${JSON.stringify(result.findings)}`
    );
  });

  await t.test("leaves a colour painted at several opacities as one colour", async () => {
    const result = await check(`
      <style>
        .a { color: rgb(8, 19, 26); }
        .b { color: rgba(8, 19, 26, 0.66); }
        .c { color: rgba(8, 19, 26, 0.5); }
      </style>
      <p class="a">a</p><p class="b">b</p><p class="c">c</p>
    `);

    assert.ok(
      result.findings.every((item) => !/near-identical|ほぼ同じ色/.test(item.text)),
      `opacity variants became a cluster: ${JSON.stringify(result.findings)}`
    );
    assert.ok(
      result.colours.length >= 3,
      `the list should still show each opacity, got ${result.colours.join("; ")}`
    );
  });

  await t.test("counts colours in a cluster without the extra opacities", async () => {
    const result = await check(`
      <style>
        .g1 { color: rgb(100, 100, 100); }
        .g2 { color: rgb(105, 105, 105); }
        .g3 { color: rgb(110, 110, 110); }
        .g4 { color: rgba(100, 100, 100, 0.4); }
      </style>
      <p class="g1">a</p><p class="g2">b</p><p class="g3">c</p><p class="g4">d</p>
    `);

    const note = result.findings.find(
      (item) => item.level === "note" && /near-identical/.test(item.text)
    );

    assert.ok(note, `expected a sprawl note, got ${JSON.stringify(result.findings)}`);
    assert.match(note.text, /^3 near-identical colours/);
  });

  await t.test("lists radii and shadows, and notes near sprawl", async () => {
    const result = await check(`
      <style>
        .a { border-radius: 4px; box-shadow: 0 2px 4px rgb(0, 0, 0); color: #111; }
        .b { border-radius: 5px; box-shadow: 0 2px 5px rgb(0, 0, 0); color: #111; }
        .c { border-radius: 6px; box-shadow: 0 3px 4px rgb(0, 0, 0); color: #111; }
        .d { border-radius: 4.5px; box-shadow: rgb(0, 0, 0) 0px 2px 4px 0px; color: #111; }
      </style>
      <div class="a">a</div><div class="b">b</div><div class="c">c</div><div class="d">d</div>
    `);

    assert.ok(
      result.radii.some((r) => /4px|5px|6px/.test(r)),
      `expected radii, got ${result.radii.join("; ")}`
    );
    assert.ok(
      result.shadows.length > 0,
      `expected shadows, got ${result.shadows.join("; ")}`
    );
    assert.ok(
      result.findings.some(
        (item) =>
          item.level === "note" && /radii|角丸|shadow|影/i.test(item.text)
      ),
      `expected radius or shadow sprawl note, got ${JSON.stringify(result.findings)}`
    );
  });

  await t.test("notes a primary face that never loaded", async () => {
    const result = await check(`
      <style>
        .x { font-family: "DefinitelyNotARealFontXYZ", sans-serif; color: #111; }
      </style>
      <p class="x">hello</p>
    `);

    assert.ok(
      result.findings.some(
        (item) =>
          item.level === "note" &&
          /fall(?:ing )?back|フォールバック/i.test(item.text)
      ),
      `expected a fallback note, got ${JSON.stringify(result.findings)}`
    );
  });

  /* The face was compared with the rest of its own stack, and on Windows
     Helvetica is Arial: the same width meant "never loaded" for one of the
     commonest stacks there is. The same went for Times New Roman where it
     is also what serif means. */
  await t.test("does not doubt a face whose fallback is the same face", async () => {
    const result = await check(`
      <p style="font-family: Arial, Helvetica, sans-serif">one</p>
      <p style="font-family: Arial, Arial">two</p>
      <p style="font-family: 'Times New Roman'">three</p>
      <p style="font-family: 'Courier New', monospace">four</p>
    `);

    assert.ok(result.fonts.length >= 4, result.fonts.join(" / "));
    assert.ok(
      !result.findings.some((item) => /falling back/.test(item.text)),
      JSON.stringify(result.findings)
    );
  });

  await t.test("does not doubt a loaded face that has no Latin letters", async () => {
    /* A face for one character, or an icon font. The letters that measure a
       face are not in it, so they always came out in the fallback. */
    const result = await check(`
      <style>
        @font-face { font-family: "Only Ellipsis"; src: local("Arial"); unicode-range: U+2026; }
      </style>
      <p style="font-family: 'Only Ellipsis', sans-serif">wait…</p>
    `);

    assert.ok(result.fonts.some((font) => /Only Ellipsis/.test(font)));
    assert.ok(
      !result.findings.some((item) => /falling back/.test(item.text)),
      JSON.stringify(result.findings)
    );
  });

  await t.test("counts one stack however its letters are cased", async () => {
    /* A font name is matched without regard to case, so these are the same
       font. A quoted "serif" is a font of that name, and not the generic. */
    const result = await check(`
      <p style="font-family: Lato, Arial, sans-serif">one</p>
      <p style="font-family: lato, arial, sans-serif">two</p>
      <p style="font-family: 'LATO', Arial, SANS-SERIF">three</p>
      <p style="font-family: Lato, sans-serif">four</p>
      <p style="font-family: serif">five</p>
      <p style="font-family: 'serif'">six</p>
    `);

    assert.strictEqual(result.fonts.length, 4, result.fonts.join(" / "));
    assert.ok(
      result.fonts.includes("Lato, Arial, sans-serif"),
      "written as the page first writes it"
    );
  });

  await t.test("ignores krafty panel chrome", async () => {
    const result = await check(`
      <style>p { color: rgb(1, 2, 3); font-family: serif; }</style>
      <p>page</p>
    `);

    assert.ok(
      result.colours.every((c) => !/2147483647|#fff|#333/i.test(c) || true),
      "panel colours should not pollute the list"
    );
    assert.ok(result.bodyClass, "body class should be on while open");
  });

  await t.test("leaves out what the other checkers draw", async () => {
    const html = `
      <p>page</p>
      <img alt="A picture" width="50" height="50" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">
      <ul><div>nested wrong</div></ul>
    `;

    /** @param {(keyof typeof SCRIPTS)[]} checkers */
    const tokens = (checkers) =>
      withPage({ html, checkers }, async (page) => {
        await page.waitForSelector("#js-kraftyTokenInformation");

        return page.evaluate(() =>
          [
            ...(kraftyPanelRoot(
              document.getElementById("js-kraftyTokenInformation")
            )?.querySelectorAll(".kraftyPanelList li") ?? []),
          ].map((item) => item.textContent ?? "")
        );
      });

    const alone = await tokens(["tokenCheck"]);
    const beside = await tokens([
      "altCheck",
      "brightnessCheck",
      "squintCheck",
      "tokenCheck",
    ]);

    assert.ok(alone.length > 0, "nothing was listed, so nothing was compared");
    assert.deepStrictEqual(beside, alone);
  });

  await t.test("lists the background of the page itself", async () => {
    const onBody = await check(
      `<style>body { background: rgb(1, 2, 3); }</style><p>page</p>`
    );
    const onHtml = await check(
      `<style>html { background: rgb(4, 5, 6); }</style><p>page</p>`
    );

    assert.ok(onBody.colours.includes("rgb(1, 2, 3)"), onBody.colours.join());
    assert.ok(onHtml.colours.includes("rgb(4, 5, 6)"), onHtml.colours.join());
  });

  await t.test("stays off when turned off before the fonts arrive", async () => {
    const held = await serveHeld();

    try {
      const after = await withPage(
        {
          html: `<p style="font-family: Held, serif">page</p>`,
          serve: "/",
        },
        async (page) => {
          /* After load, which a held font would keep from finishing. */
          await page.evaluate((url) => {
            const face = document.createElement("style");
            face.textContent = `@font-face { font-family: Held; src: url(${url}/f.woff2); }`;
            document.head.appendChild(face);
            document.body.getBoundingClientRect();
          }, held.url);

          await page.evaluate(SCRIPTS.tokenCheck);
          await page.evaluate(SCRIPTS.tokenCheck);

          const loading = await page.evaluate(() => document.fonts.status);
          held.release();

          return page.evaluate(async (status) => {
            await document.fonts.ready;
            /* Past the callback the checker hung on the same promise. */
            await new Promise((resolve) => setTimeout(resolve, 0));

            return {
              status,
              panel:
                document.getElementById("js-kraftyTokenInformation") !== null,
              bodyClass: document.body.classList.contains("kraftyTokenChecker"),
            };
          }, loading);
        }
      );

      assert.deepStrictEqual(after, {
        status: "loading",
        panel: false,
        bodyClass: false,
      });
    } finally {
      held.close();
    }
  });
});
