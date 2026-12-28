// @ts-check

/* The leftovers checker reports development artefacts a page shipped with -
   the decidable half of roadmap item 12: resource addresses, which are on
   the element as written and need no judgement.

   Most of these are about not reporting a page that is fine, which is where
   a check like this fails: a relative URL on a page served from localhost
   resolves to localhost, and flagging it would fill the panel on the
   developer's own screen.

   Mixed content's positive case and the staging check's own-host exclusion
   use the https harness in support.js (self-signed cert + optional Host
   mapping). The negative - that an http resource on an http page is not
   called mixed - still rides the clean-page test below. */

const { test } = require("node:test");
const assert = require("node:assert");
const { withPage, SCRIPTS } = require("./support.js");

/**
 * @param {string} html
 * @param {string} [serve]
 */
async function check(html, serve) {
  return withPage(
    { html, checkers: ["leftoversCheck"], serve },
    async (page) =>
      page.evaluate(() => {
        const panel = document.getElementById("js-kraftyLeftoversInformation");
        const root = kraftyPanelRoot(panel);

        return {
          findings: [...(root?.querySelectorAll(".kraftyCheck") ?? [])].map(
            (item) => item.textContent ?? ""
          ),
          rows: [...(root?.querySelectorAll(".kraftyPanelList li") ?? [])].map(
            (item) => item.textContent ?? ""
          ),
          summary:
            root?.querySelector(".kraftyChecksSummary")?.textContent ?? "",
        };
      })
  );
}

/**
 * @param {{ findings: string[] }} result
 * @param {RegExp} pattern
 */
const matchingFindings = (result, pattern) =>
  result.findings.filter((text) => pattern.test(text));

test("leftovers checker", async (t) => {
  await t.test("reports a resource pointing at localhost", async () => {
    /* The handover embarrassment this is aimed at: a production page loading
       from the developer's own machine. */
    const result = await check(`<img src="http://localhost:3000/hero.png">`);

    assert.strictEqual(matchingFindings(result, /local or private/).length, 1);
    assert.strictEqual(result.rows.length, 1);
    assert.match(result.rows[0], /localhost:3000/);
  });

  await t.test("reports a private network address", async () => {
    const result = await check(
      `<link rel="stylesheet" href="http://192.168.1.5/app.css">`
    );

    assert.strictEqual(matchingFindings(result, /local or private/).length, 1);
    assert.match(result.rows[0], /192\.168\.1\.5/);
  });

  await t.test("reports a placeholder image service", async () => {
    const result = await check(`<img src="https://placehold.co/600x400">`);

    assert.strictEqual(matchingFindings(result, /placeholder service/).length, 1);
  });

  await t.test("reports a staging-looking host as a note", async () => {
    const result = await check(
      `<script src="https://staging.example.com/app.js"></script>`
    );

    const found = matchingFindings(result, /staging-looking/);
    assert.strictEqual(found.length, 1);
    assert.match(result.rows[0], /staging\.example\.com/);
  });

  await t.test("reports mixed content on an https page", async () => {
    /* Needs a real https origin: location.protocol is what classify() reads.
       The self-signed fixture is accepted under ignoreHTTPSErrors. */
    const result = await withPage(
      {
        html: `<img src="https://cdn.example.com/hero.png">
               <script src="http://cdn.example.com/app.js"></script>`,
        checkers: ["leftoversCheck"],
        serve: "/",
        https: true,
      },
      async (page) =>
        page.evaluate(() => {
          const root = kraftyPanelRoot(
            document.getElementById("js-kraftyLeftoversInformation")
          );

          return {
            protocol: location.protocol,
            findings: [...(root?.querySelectorAll(".kraftyCheck") ?? [])].map(
              (item) => item.textContent ?? ""
            ),
            rows: [...(root?.querySelectorAll(".kraftyPanelList li") ?? [])].map(
              (item) => item.textContent ?? ""
            ),
          };
        })
    );

    assert.strictEqual(result.protocol, "https:");
    assert.strictEqual(
      result.findings.filter((text) => /loads over http/.test(text)).length,
      1
    );
    assert.ok(
      result.rows.some((row) => /cdn\.example\.com\/app\.js/.test(row)),
      "the http script is listed"
    );
  });

  await t.test("does not call the page's own staging host a leftover", async () => {
    /* Page served as staging.example.com: its relative URLs and absolute
       same-host URLs are where the page is, not leftovers left in production. */
    const result = await withPage(
      {
        html: `<img src="/logo.png">
               <script src="https://staging.example.com/app.js"></script>
               <script src="https://dev.example.com/other.js"></script>`,
        checkers: ["leftoversCheck"],
        serve: "/",
        https: true,
        host: "staging.example.com",
      },
      async (page) =>
        page.evaluate(() => {
          const root = kraftyPanelRoot(
            document.getElementById("js-kraftyLeftoversInformation")
          );

          return {
            host: location.hostname,
            findings: [...(root?.querySelectorAll(".kraftyCheck") ?? [])].map(
              (item) => item.textContent ?? ""
            ),
            rows: [...(root?.querySelectorAll(".kraftyPanelList li") ?? [])].map(
              (item) => item.textContent ?? ""
            ),
          };
        })
    );

    assert.strictEqual(result.host, "staging.example.com");
    assert.strictEqual(
      result.findings.filter((text) => /staging-looking/.test(text)).length,
      1,
      "only the other staging host is noted"
    );
    assert.ok(
      result.rows.some((row) => /dev\.example\.com/.test(row)),
      "dev.example.com is listed"
    );
    assert.ok(
      !result.rows.some((row) => /staging\.example\.com/.test(row)),
      "the page's own staging host is not listed"
    );
  });

  await t.test("does not call an ordinary host staging by its letters", async () => {
    /* Only the first label counts: latest. and contest. carry the letters of
       test. but are not it. */
    const result = await check(
      `<img src="https://latest.example.com/a.png">
       <a href="https://contest.example.com/b">b</a>`
    );

    assert.strictEqual(matchingFindings(result, /staging-looking/).length, 0);
  });

  await t.test("reports a developer marker left in an HTML comment", async () => {
    const result = await check(
      `<!-- TODO: swap the placeholder copy --><p>Text</p><!-- 後日差し替え -->`
    );

    const found = matchingFindings(result, /developer marker/);
    assert.strictEqual(found.length, 1);
    assert.match(found[0], /\b2\b/);
    assert.ok(
      result.rows.some((row) => /TODO/.test(row)),
      "the marked comment is listed by its text"
    );
  });

  await t.test("leaves an ordinary comment alone", async () => {
    const result = await check(`<!-- header starts here --><p>Text</p>`);
    assert.strictEqual(matchingFindings(result, /developer marker/).length, 0);
  });

  await t.test("does not flag the page's own local host", async () => {
    /* Served from 127.0.0.1, so a relative URL resolves there. That is where
       the page is, not a leftover; only a local host that is not the page's
       own is one. An ordinary external resource is fine too, and an http one
       on this http page is not mixed content. */
    const result = await check(
      `<img src="/logo.png">
       <a href="https://example.com/about">About</a>
       <script src="http://cdn.example.com/app.js"></script>`,
      "/"
    );

    assert.deepStrictEqual(result.findings, []);
    assert.match(result.summary, /automatically/);
  });

  await t.test("calls an address mixed content only where it is loaded", async () => {
    /** @param {string} html @returns {Promise<string[]>} */
    const mixed = (html) =>
      withPage(
        { html, checkers: ["leftoversCheck"], serve: "/", https: true },
        (page) =>
          page.evaluate(() =>
            [
              ...(kraftyPanelRoot(
                document.getElementById("js-kraftyLeftoversInformation")
              )?.querySelectorAll(".kraftyPanelList code") ?? []),
            ].map((item) => item.textContent ?? "")
          )
      );

    /* An address to go to, or to read about the page. Nothing is fetched,
       so there is nothing for the browser to block. */
    assert.deepStrictEqual(
      await mixed(`
        <a href="http://example.com/a">Link</a>
        <map name="m"><area href="http://example.com/b" alt="b"></map>
        <link rel="search" href="http://example.com/opensearch.xml">
        <link rel="canonical" href="http://example.com/c">
        <link rel="alternate" hreflang="en" href="http://example.com/d">`),
      []
    );

    const loaded = await mixed(`
      <link rel="stylesheet" href="http://example.com/1.css">
      <link rel="shortcut icon" href="http://example.com/2.ico">
      <link rel="preload" as="font" href="http://example.com/3.woff2">
      <iframe src="http://example.com/4.html"></iframe>
      <img srcset="http://example.com/5.png 2x">
      <svg><image href="http://example.com/6.png"/></svg>`);

    assert.strictEqual(loaded.length, 6, loaded.join("\n"));
  });

  await t.test("tells what is asked for over https from what is blocked", async () => {
    /* Read off Chrome 159, element by element. An image picked from a
       srcset or a picture is blocked; a plain one is not. */
    const upgraded = [
      `<img src="http://example.com/img.png">`,
      `<input type="image" alt="" src="http://example.com/input.png">`,
      `<svg><image href="http://example.com/svg.png"/></svg>`,
      `<video src="http://example.com/video.mp4"></video>`,
      `<audio><source src="http://example.com/source.mp3"></audio>`,
      `<link rel="preload" as="image" href="http://example.com/preload.png">`,
    ];
    const blocked = [
      `<img srcset="http://example.com/set.png 1x">`,
      `<picture><source srcset="http://example.com/pick.png"><img alt=""></picture>`,
      `<picture><img src="http://example.com/inside.png"></picture>`,
      `<iframe src="http://example.com/frame"></iframe>`,
      `<link rel="preload" as="font" href="http://example.com/font.woff2">`,
      `<link rel="shortcut icon" href="http://example.com/favicon.ico">`,
    ];

    /** @param {string} html */
    const read = (html) =>
      withPage(
        { html, checkers: ["leftoversCheck"], serve: "/", https: true },
        (page) =>
          page.evaluate(() =>
            [
              ...(kraftyPanelRoot(
                document.getElementById("js-kraftyLeftoversInformation")
              )?.querySelectorAll(".kraftyCheck") ?? []),
            ].map((item) => ({
              text: item.textContent ?? "",
              alert: item.classList.contains("kraftyCheck-alert"),
            }))
          )
      );

    const first = await read(upgraded.join(""));
    assert.strictEqual(first.length, 1, JSON.stringify(first));
    assert.match(first[0].text, /\b6\b.*over https instead/);
    assert.doesNotMatch(first[0].text, /block/);
    assert.strictEqual(first[0].alert, false);

    const second = await read(blocked.join(""));
    assert.strictEqual(second.length, 1, JSON.stringify(second));
    assert.match(second[0].text, /\b6\b.*blocks/);
    assert.strictEqual(second[0].alert, true);
  });

  await t.test("does not say a form sent over http is blocked", async () => {
    /* The browser stops on a warning page and lets the visitor send it. */
    const result = await withPage(
      {
        html: `<form action="http://example.com/send"><input name="a"></form>
               <form action="https://example.com/safe"></form>
               <form action="/own"></form>
               <script src="http://example.com/app.js"></script>`,
        checkers: ["leftoversCheck"],
        serve: "/",
        https: true,
      },
      (page) =>
        page.evaluate(() => {
          const root = kraftyPanelRoot(
            document.getElementById("js-kraftyLeftoversInformation")
          );
          /** @param {string} selector */
          const texts = (selector) =>
            [...(root?.querySelectorAll(selector) ?? [])].map(
              (item) => item.textContent ?? ""
            );

          return {
            findings: texts(".kraftyCheck"),
            rows: texts(".kraftyPanelList code"),
          };
        })
    );

    assert.strictEqual(matchingFindings(result, /1 resource.*blocks/).length, 1);

    const form = matchingFindings(result, /1 form\b/);
    assert.strictEqual(form.length, 1, result.findings.join(" | "));
    assert.match(form[0], /warns/);
    assert.doesNotMatch(form[0], /block/);

    assert.deepStrictEqual(result.rows, [
      "http://example.com/app.js",
      "http://example.com/send",
    ]);
  });

  await t.test("reads where a submit button sends the form", async () => {
    /** @param {string} html */
    const read = (html) =>
      withPage(
        { html, checkers: ["leftoversCheck"], serve: "/", https: true },
        (page) =>
          page.evaluate(() => {
            const root = kraftyPanelRoot(
              document.getElementById("js-kraftyLeftoversInformation")
            );
            /** @param {string} selector */
            const texts = (selector) =>
              [...(root?.querySelectorAll(selector) ?? [])].map(
                (item) => item.textContent ?? ""
              );

            return {
              findings: texts(".kraftyCheck"),
              rows: texts(".kraftyPanelList code"),
            };
          })
      );

    const sent = await read(`
      <form action="http://example.com/0">
        <button formaction="http://example.com/1">a</button>
        <input type="submit" formaction="http://example.com/2">
      </form>
      <form id="far"></form>
      <input type="image" alt="b" src="/b.png" form="far" formaction="http://example.com/3">
      <form><button formaction="http://localhost:3000/4">c</button></form>`);

    /* Three addresses, and two forms. */
    assert.strictEqual(matchingFindings(sent, /\b2 forms\b.*warns/).length, 1);
    assert.strictEqual(matchingFindings(sent, /over https instead/).length, 0);
    assert.deepStrictEqual([...sent.rows].sort(), [
      "http://example.com/0",
      "http://example.com/1",
      "http://example.com/2",
      "http://example.com/3",
      "http://localhost:3000/4",
    ]);

    /* Neither of these sends anything. */
    const idle = await read(`
      <form><button type="button" formaction="http://example.com/1">a</button></form>
      <button formaction="http://example.com/2">b</button>`);
    assert.deepStrictEqual(idle.findings, []);
  });

  await t.test("leaves a fragment or mailto alone", async () => {
    /* new URL throws on these against about:blank, and there is nothing to
       classify anyway. They must not become findings or errors. */
    const result = await check(
      `<a href="#main">Skip</a><a href="mailto:x@example.com">Mail</a>`
    );

    assert.deepStrictEqual(result.findings, []);
  });

  await t.test("reports Lorem ipsum as dummy text", async () => {
    const result = await check(
      `<p>Lorem ipsum dolor sit amet, consectetur adipiscing elit.</p>`
    );

    const found = matchingFindings(result, /dummy or placeholder/);
    assert.strictEqual(found.length, 1);
    assert.ok(
      result.rows.some((row) => /Lorem ipsum/.test(row)),
      "the fragment is listed by its text"
    );
  });

  await t.test("reports a repeated-letter run as dummy text", async () => {
    /* あああ - the everyday Japanese keyboard-mash placeholder. */
    const result = await check(`<h2>あああ</h2>`);
    assert.strictEqual(matchingFindings(result, /dummy or placeholder/).length, 1);
  });

  await t.test("reports a Latin mash of four letters, not a three-letter acronym", async () => {
    /* Found on ja.wikipedia.org (WWW, IIIR) and a personal site (AAA in a
       handle): three Latin letters repeating is ordinary acronym noise. */
    const acronym = await check(`<p>WWWにおいて</p><p>IIIR Working</p>`);
    assert.strictEqual(
      matchingFindings(acronym, /dummy or placeholder/).length,
      0
    );

    const mash = await check(`<p>aaaa</p>`);
    assert.strictEqual(matchingFindings(mash, /dummy or placeholder/).length, 1);
  });

  await t.test("reports a filler word that is the whole of an element", async () => {
    const result = await check(`<p>テストです</p>`);
    assert.strictEqual(matchingFindings(result, /dummy or placeholder/).length, 1);
  });

  await t.test("leaves a filler word alone inside real copy", async () => {
    /* サンプル is dummy only when it is the whole text; inside a phrase it is
       an ordinary word, and 無料サンプル is real copy. */
    const result = await check(`<p>無料サンプルを請求する</p>`);
    assert.strictEqual(matchingFindings(result, /dummy or placeholder/).length, 0);
  });

  await t.test("spares a comparison table of single marks", async () => {
    /* ○ and × alone, and different marks side by side, are a real legend;
       only the same mark repeated (○○) reads as a placeholder. */
    const result = await check(
      `<table><tbody><tr><td>○</td><td>×</td><td>△</td></tr></tbody></table>`
    );
    assert.strictEqual(matchingFindings(result, /dummy or placeholder/).length, 0);
  });

  await t.test("reports a repeated placeholder mark", async () => {
    const result = await check(`<p>○○について</p>`);
    assert.strictEqual(matchingFindings(result, /dummy or placeholder/).length, 1);
  });

  await t.test("does not read dummy text from a script or a hidden element", async () => {
    /* Script text is code, a display:none fragment reaches nobody, and an
       aria-hidden one is out of the accessibility tree - none is copy a
       reader was left looking at. */
    const result = await check(
      `<script>var placeholder = "あああ";</script>
       <p style="display:none">テストです</p>
       <span aria-hidden="true">Lorem ipsum dolor</span>`
    );
    assert.strictEqual(matchingFindings(result, /dummy or placeholder/).length, 0);
  });

  await t.test("leaves ordinary copy alone", async () => {
    const result = await check(
      `<h1>会社概要</h1><p>私たちは1998年の創業以来、地域に根ざしたサービスを提供しています。</p>`
    );
    assert.strictEqual(matchingFindings(result, /dummy or placeholder/).length, 0);
  });

  await t.test("leaves nothing behind when toggled off", async () => {
    const after = await withPage(
      {
        html: `<img src="http://localhost:3000/x.png">`,
        checkers: ["leftoversCheck"],
      },
      async (page) => {
        await page.evaluate(SCRIPTS.leftoversCheck);

        return page.evaluate(() => ({
          panel:
            document.getElementById("js-kraftyLeftoversInformation") !== null,
          bodyClass: document.body.classList.contains("kraftyLeftoversChecker"),
        }));
      }
    );

    assert.strictEqual(after.panel, false);
    assert.strictEqual(after.bodyClass, false);
  });

  await t.test("does not take an ordinary word for a marker", async () => {
    const result = await check(
      `<!-- 273 66 Template:仮リンク --><!-- 仮想スクロール --><!-- 平仮名 --><p>Text</p>`
    );
    assert.deepStrictEqual(result.findings, []);

    const marked = await check(`<!-- 仮テキスト --><!-- 仮設定 --><p>Text</p>`);
    assert.strictEqual(marked.rows.length, 2);
  });
});
