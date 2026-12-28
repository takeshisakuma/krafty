// @ts-check

/* The manuscript checker is a reading skin, not a stylesheet switch. What
   the page hid stays hidden, a box that was off screen stays off screen, and
   a bar that was covering the viewport joins the text. The panel test is
   the brightness checker's: nothing here may become the containing block
   for a fixed panel. */

const { test } = require("node:test");
const assert = require("node:assert");
const { withPage, SCRIPTS } = require("./support.js");

const PAGE = `<style>
  body { margin: 0; color: #fff; background: #111; font-family: "NotARealFont", sans-serif; }
  p { color: #fff !important; background: #111 !important; }
  header { position: fixed; top: 0; left: 0; right: 0; height: 48px; background: #f00; z-index: 5; }
  nav { display: flex; flex-direction: row; gap: 40px; }
  ul { list-style: none; padding: 0; }
  .secret { display: none; }
  .drawer { position: fixed; left: -800px; top: 0; width: 240px; }
  h1 { font-size: 12px; margin: 0; }
  #hero { background-image: linear-gradient(#f00, #00f); color: #fff; }
  #vert { writing-mode: vertical-rl; text-align: center; }
  #band { height: 36px; }
  #band b { display: block; height: 30px; }
  #cols { column-count: 3; column-width: 80px; }
  #slot { height: 16px; overflow: visible; display: flex; flex-direction: column; }
  #bird { width: 1.4rem; height: 1.4rem; }
  #spill { height: 12px; overflow: visible; }
  #row { height: 28px; overflow: hidden; display: flex; flex-direction: row; gap: 16px; }
  #clip { height: 24px; overflow: hidden; }
  #stage { height: 400px; }
  #follow.stuck {
    position: fixed !important;
    top: 0;
    left: 0;
    right: 0;
    height: 80px;
    background: #fff;
    z-index: 9;
  }
  #pill {
    position: absolute;
    top: 8px;
    right: 8px;
    display: flex;
    justify-content: center;
    align-items: center;
    background: #7f0000;
    color: #fff;
    border-radius: 40px;
    min-height: 48px;
    height: 48px;
    padding: 8px 32px;
  }
  #pill::before { content: "★"; background: #7f0000; }
</style>
<header id="bar">Site header</header>
<div id="drawer" class="drawer"><p>Off canvas navigation that should stay off the screen even when the line is long enough to fill a column of the manuscript.</p></div>
<div id="secret" class="secret">Hidden menu state</div>
<p id="attr" hidden>Attribute hidden</p>
<nav id="nav"><a id="home" href="#h">Home</a><a id="about" href="#a">About the company</a></nav>
<main>
  <h1 id="title">Page title</h1>
  <p id="lead">A sentence you would copy.</p>
  <ul id="list"><li>First point</li></ul>
  <div id="hero">Hero words</div>
  <img id="pic" alt="A picture" width="40" height="40" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7">
  <details id="more"><summary>More</summary><p id="inside">Inside the disclosure.</p></details>
  <button id="go" type="button">press</button>
  <input id="field" type="text" value="Name">
  <div id="band"><b id="band-a">Logo</b><b id="band-b">Menu</b></div>
  <p id="cols">Words that a page had set in several columns.</p>
  <div id="slot"><a id="icon" href="#i"><svg id="bird" viewBox="0 0 16 16"><rect width="16" height="16"></rect></svg></a></div>
  <p id="under">Under the icon</p>
  <div id="spill"><p id="spill-line">A line that is taller than its bar</p></div>
  <p id="after-spill">After the bar</p>
  <div id="row"><a id="row-a" href="#a">Alpha</a><a id="row-b" href="#b">Beta</a></div>
  <p id="after-row">After the row</p>
  <div id="clip"><p id="clip-a">Visible row</p><p id="clip-b">Already hidden row</p></div>
  <div id="stage"><div id="stage-body" style="height:80px">Picture</div></div>
  <p id="after-stage">After the stage</p>
  <div id="follow">Following bar</div>
  <p id="under-follow">Words underneath the bar</p>
  <p id="vert">縦の文</p>
  <a id="pill" href="#s">詳細を見る</a>
  <a id="stretch" href="#t" style="display:block;width:100%">Home</a>
  <a id="card" href="#c" style="display:block"><span id="card-label">Read more</span><h2 id="card-title">Card title</h2><p id="card-copy">A short description.</p></a>
  <a id="wrapped" href="#w" style="display:flex"><span id="wrapped-label">ラベル</span></a>
  <a id="hidden-link" class="secret" href="#z">Secret link</a>
  <div id="ghost" style="position:absolute;top:12px;left:12px;width:80px;height:24px;visibility:hidden">Ghost label</div>
  <a id="below" href="#b" style="position:absolute;top:3200px;left:24px;background:#7f0000;border-radius:40px;height:48px">詳細を見る</a>
  <div id="areas" style="display:grid;grid-template-areas:'sidebar contents advertisement';grid-template-columns:160px 1fr 160px">
    <div id="areas-side" style="grid-area:sidebar">Side</div>
    <div id="areas-main" style="grid-area:contents">Main words of the article</div>
    <div id="areas-ad" style="grid-area:advertisement">Advertisement</div>
  </div>
  <div id="placed" style="display:grid;grid-template-columns:1fr 1fr">
    <div id="placed-a" style="grid-column:1">Left column</div>
    <div id="placed-b" style="grid-column:2">Right column</div>
  </div>
  <div id="gflow" style="display:grid;grid-auto-flow:column">
    <div id="gflow-a">First</div>
    <div id="gflow-b">Second</div>
  </div>
  <div id="shut" style="display:grid;grid-template-rows:0fr">
    <div id="shut-body" style="overflow:hidden;min-height:0">A disclosure the page had shut.</div>
  </div>
</main>`;

/* What a page can still do to the words once colour, size and position are
   plain. Kept apart from PAGE because it also dresses html and body. */
const DRESSED = `<style>
  @keyframes fade { from { opacity: 0; } to { opacity: 1; } }
  html { writing-mode: vertical-rl; }
  body { position: absolute; left: 400px; transform: translateX(100px); height: 100px;
    border: 9px solid red; letter-spacing: 5px; filter: grayscale(1); }
  body::before { content: "PSEUDO"; display: block; height: 200px; }
  #gradient { background: linear-gradient(red, blue); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
  #zero, #wide { display: flex; }
  #zero > * { flex: 1 1 0px; }
  #wide > * { flex: 0 0 300px; }
  #moved { translate: -900px 0; rotate: 20deg; scale: 2; }
  #cap::first-letter { font-size: 80px; color: red; float: left; }
  #cap::first-line { color: lime; }
  #swap { display: flex; }
  #swap-a { order: 2; }
  #rows { display: grid; grid-auto-rows: 300px; }
  #square { aspect-ratio: 1; }
  #fade { opacity: 0; animation: fade 60s 60s forwards; }
  #type { font-style: italic; font-variant: small-caps; font-stretch: 50%; font-feature-settings: "palt";
    -webkit-text-stroke: 2px red; text-emphasis: dot; text-align-last: center; text-combine-upright: all;
    vertical-align: super; word-break: break-all; initial-letter: 3; }
  #effect { filter: blur(2px); backdrop-filter: blur(2px); mix-blend-mode: difference;
    mask-image: linear-gradient(#000, transparent); zoom: 2; outline: 3px solid red; transition: all 3s;
    -webkit-box-reflect: below; }
  #indent { text-indent: -9999px; }
</style>
<h2 id="gradient">Gradient heading</h2>
<div id="zero"><div id="zero-a">One</div><div id="zero-b">Two</div></div>
<div id="wide"><div id="wide-a">One</div><div id="wide-b">Two</div></div>
<div id="moved">Moved</div>
<p id="cap">Once upon a time</p>
<p id="linked"><a id="linked-a" href="#x">Linked</a> words</p>
<div id="swap"><div id="swap-a">First</div><div id="swap-b">Second</div></div>
<div id="rows"><div id="rows-a">Short</div></div>
<div id="square">Short</div>
<p id="fade">Faded in</p>
<div id="type">Type</div>
<div id="effect">Effect</div>
<p>x<sup id="sup">2</sup> <em><span id="stress">stress</span></em></p>
<div id="indent">Replaced by a picture</div>
<button id="focus" type="button">Focus</button>
<svg width="20" height="20"><mask id="m"></mask><g id="part" mask="url(#m)"></g></svg>`;

test("manuscript checker", async (t) => {
  await t.test("reads as a column and leaves hidden content hidden", async () => {
    const seen = await withPage(
      { html: PAGE, checkers: ["manuscriptCheck"], width: 900, height: 700 },
      async (page) =>
        page.evaluate(() => {
          /**
           * @param {string} id
           */
          const rect = (id) => {
            const el = document.getElementById(id);
            const box = el ? el.getBoundingClientRect() : null;
            return box
              ? { top: box.top, bottom: box.bottom, left: box.left, right: box.right }
              : null;
          };
          /**
           * @param {string} id
           */
          const style = (id) => {
            const el = document.getElementById(id);
            return el ? getComputedStyle(el) : null;
          };
          const lead = style("lead");
          const title = style("title");
          const bar = style("bar");
          const secret = style("secret");
          const attr = style("attr");
          const home = style("home");
          const nav = style("nav");
          const list = style("list");
          const hero = style("hero");
          const body = getComputedStyle(document.body);

          const leadNode = document.getElementById("lead");
          const range = document.createRange();
          if (leadNode) {
            range.selectNodeContents(leadNode);
          }
          const selection = getSelection();
          selection?.removeAllRanges();
          selection?.addRange(range);

          return {
            bodyClass: document.body.classList.contains("kraftyManuscriptChecker"),
            rootClass: document.documentElement.classList.contains(
              "kraftyManuscriptRoot"
            ),
            maxWidth: body.maxWidth,
            display: body.display,
            font: lead ? lead.fontFamily : "",
            leadColor: lead ? lead.color : "",
            leadSelect: lead ? lead.userSelect : "",
            selected: selection?.toString() ?? "",
            titleSize: title ? Number.parseFloat(title.fontSize) : 0,
            leadSize: lead ? Number.parseFloat(lead.fontSize) : 0,
            barPosition: bar ? bar.position : "",
            barBox: rect("bar"),
            titleBox: rect("title"),
            drawerBox: rect("drawer"),
            secretDisplay: secret ? secret.display : "",
            attrDisplay: attr ? attr.display : "",
            hiddenInText: (document.body.innerText || "").includes("Hidden menu state"),
            flex: nav ? nav.flexDirection : "",
            homeBox: rect("home"),
            aboutBox: rect("about"),
            listStyle: list ? list.listStyleType : "",
            linkDecoration: home ? home.textDecorationLine : "",
            heroImage: hero ? hero.backgroundImage : "",
            picDisplay: style("pic")?.display ?? "",
            /* Closed <details> hides its body without display:none, so the
               box is what says whether the words stayed out of the page. */
            insideHidden: document.getElementById("inside")?.checkVisibility() === false,
          };
        })
    );

    assert.strictEqual(seen.bodyClass, true);
    assert.strictEqual(seen.rootClass, true);
    assert.strictEqual(seen.display, "block");
    assert.strictEqual(seen.maxWidth, "680px");
    assert.ok(
      seen.font.includes("system-ui"),
      `the page font should be replaced, got ${seen.font}`
    );
    assert.notStrictEqual(seen.leadColor, "rgb(255, 255, 255)");
    assert.strictEqual(seen.leadSelect, "text");
    assert.strictEqual(seen.selected, "A sentence you would copy.");
    assert.ok(
      seen.titleSize > seen.leadSize,
      `a heading should outrank the body, ${seen.titleSize} vs ${seen.leadSize}`
    );
    assert.strictEqual(seen.barPosition, "static");
    assert.ok(seen.barBox && seen.titleBox);
    assert.ok(
      seen.titleBox.top >= seen.barBox.bottom - 1,
      `the header should join the flow above the title, bar ${JSON.stringify(seen.barBox)} title ${JSON.stringify(seen.titleBox)}`
    );
    assert.ok(seen.drawerBox);
    assert.ok(
      seen.drawerBox.right <= 1 && seen.drawerBox.left < -100,
      `an off-screen drawer should stay off screen, got ${JSON.stringify(seen.drawerBox)}`
    );
    assert.strictEqual(seen.secretDisplay, "none");
    assert.strictEqual(seen.attrDisplay, "none");
    assert.strictEqual(seen.hiddenInText, false);
    assert.strictEqual(seen.flex, "column");
    assert.ok(seen.homeBox && seen.aboutBox);
    assert.ok(
      seen.aboutBox.top >= seen.homeBox.bottom - 1,
      `a row of links should stack, ${JSON.stringify(seen.homeBox)} then ${JSON.stringify(seen.aboutBox)}`
    );
    assert.strictEqual(seen.listStyle, "disc");
    assert.strictEqual(seen.linkDecoration, "underline");
    assert.strictEqual(seen.heroImage, "none");
    assert.notStrictEqual(seen.picDisplay, "none");
    assert.strictEqual(seen.insideHidden, true);
  });

  await t.test("a link is the underlined words, only as wide as they are", async () => {
    const seen = await withPage(
      { html: PAGE, checkers: ["manuscriptCheck"], width: 900, height: 700 },
      async (page) => {
        const measured = await page.evaluate(() => {
          /**
           * @param {string} id
           */
          const paint = (id) => {
            const el = document.getElementById(id);
            if (!el) {
              return null;
            }
            const style = getComputedStyle(el);
            return { color: style.color, decoration: style.textDecorationLine };
          };
          /**
           * @param {string} id
           */
          const box = (id) => document.getElementById(id)?.getBoundingClientRect() ?? null;
          const home = box("home");
          const nav = box("nav");
          const stretch = box("stretch");
          const hidden = document.getElementById("hidden-link");
          const beside = home
            ? document.elementFromPoint(home.right + 24, home.top + home.height / 2)
            : null;

          return {
            label: paint("card-label"),
            title: paint("card-title"),
            copy: paint("card-copy"),
            wrapped: paint("wrapped-label"),
            button: paint("go"),
            hidden: hidden ? getComputedStyle(hidden).display : "",
            homeWidth: home ? home.width : 0,
            navWidth: nav ? nav.width : 0,
            stretchWidth: stretch ? stretch.width : 0,
            beside: beside?.closest("a")?.id ?? "",
          };
        });

        await page.hover("#stretch");
        const outline = await page.evaluate(() => {
          const stretch = document.getElementById("stretch");
          return stretch ? getComputedStyle(stretch).outlineStyle : "";
        });

        return { ...measured, outline };
      }
    );

    const linkBlue = "rgb(6, 69, 173)";
    for (const part of [seen.label, seen.title, seen.copy, seen.wrapped]) {
      assert.ok(part);
      assert.strictEqual(part.color, linkBlue);
      assert.strictEqual(part.decoration, "underline");
    }
    assert.ok(seen.button);
    assert.notStrictEqual(seen.button.color, linkBlue);
    assert.strictEqual(seen.button.decoration, "none");
    assert.strictEqual(seen.hidden, "none");
    assert.ok(
      seen.homeWidth < seen.navWidth - 40,
      `a short link should stay within its words, ${seen.homeWidth} inside ${seen.navWidth}`
    );
    assert.ok(
      seen.stretchWidth < seen.navWidth - 40,
      `a block link should shrink to its words, ${seen.stretchWidth} inside ${seen.navWidth}`
    );
    assert.strictEqual(seen.beside, "");
    assert.strictEqual(seen.outline, "solid");
  });

  await t.test("drops vertical writing, centering and button chrome", async () => {
    const seen = await withPage(
      { html: PAGE, checkers: ["manuscriptCheck"], width: 900, height: 700 },
      async (page) =>
        page.evaluate(() => {
          const vert = document.getElementById("vert");
          const pill = document.getElementById("pill");
          const go = document.getElementById("go");
          const field = document.getElementById("field");
          const vertStyle = vert ? getComputedStyle(vert) : null;
          const pillStyle = pill ? getComputedStyle(pill) : null;
          const goStyle = go ? getComputedStyle(go) : null;
          const fieldStyle = field ? getComputedStyle(field) : null;
          const before = pill ? getComputedStyle(pill, "::before") : null;
          const below = document.getElementById("below");
          const ghost = document.getElementById("ghost");
          const belowStyle = below ? getComputedStyle(below) : null;
          const body = getComputedStyle(document.body);

          return {
            writing: vertStyle ? vertStyle.writingMode : "",
            align: vertStyle ? vertStyle.textAlign : "",
            margin: body.marginLeft,
            position: pillStyle ? pillStyle.position : "",
            justify: pillStyle ? pillStyle.justifyContent : "",
            radius: pillStyle ? pillStyle.borderRadius : "",
            fill: pillStyle ? pillStyle.backgroundColor : "",
            height: pill ? pill.getBoundingClientRect().height : 0,
            star: before ? before.content : "",
            belowFill: belowStyle ? belowStyle.backgroundColor : "",
            belowRadius: belowStyle ? belowStyle.borderRadius : "",
            ghost: ghost ? getComputedStyle(ghost).position : "",
            goBorder: goStyle ? goStyle.borderTopWidth : "",
            goFill: goStyle ? goStyle.backgroundColor : "",
            fieldBorder: fieldStyle ? fieldStyle.borderTopWidth : "",
          };
        })
    );

    assert.strictEqual(seen.writing, "horizontal-tb");
    assert.strictEqual(seen.align, "start");
    assert.strictEqual(seen.margin, "0px");
    assert.strictEqual(seen.position, "static");
    assert.notStrictEqual(seen.justify, "center");
    assert.strictEqual(seen.radius, "0px");
    assert.strictEqual(seen.fill, "rgba(0, 0, 0, 0)");
    assert.ok(seen.height < 40, `the control should shrink to its words, got ${seen.height}px`);
    assert.strictEqual(seen.star, "none");
    assert.strictEqual(seen.belowFill, "rgba(0, 0, 0, 0)");
    assert.strictEqual(seen.belowRadius, "0px");
    assert.strictEqual(seen.ghost, "absolute");
    assert.strictEqual(seen.goBorder, "0px");
    assert.strictEqual(seen.goFill, "rgba(0, 0, 0, 0)");
    assert.strictEqual(seen.fieldBorder, "1px");
  });

  await t.test("still lets the page open what it had closed", async () => {
    const opened = await withPage(
      { html: PAGE, checkers: ["manuscriptCheck"], width: 900, height: 700 },
      async (page) =>
        page.evaluate(() => {
          const secret = document.getElementById("secret");
          const details = document.getElementById("more");
          const inside = document.getElementById("inside");
          const button = document.getElementById("go");

          if (secret) {
            secret.style.display = "block";
          }
          if (details instanceof HTMLDetailsElement) {
            details.open = true;
          }
          button?.addEventListener("click", () => {
            if (button) {
              button.dataset.pressed = "yes";
            }
          });

          return {
            secret: secret ? getComputedStyle(secret).display : "",
            inside: inside ? inside.checkVisibility() : false,
          };
        })
        .then(async (styles) => {
          await page.click("#go");
          const pressed = await page.evaluate(
            () => document.getElementById("go")?.dataset.pressed ?? "no"
          );
          return { ...styles, pressed };
        })
    );

    assert.strictEqual(opened.secret, "block");
    assert.strictEqual(opened.inside, true);
    assert.strictEqual(opened.pressed, "yes");
  });

  await t.test("does not move a panel or the squint screen", async () => {
    const seen = await withPage(
      {
        html: `<div style="height:3000px"><ul><div>x</div></ul></div>`,
        checkers: ["nestCheck", "squintCheck"],
        width: 900,
        height: 600,
      },
      async (page) => {
        await page.evaluate(() => window.scrollTo(0, 1200));

        const before = await page.evaluate(
          () =>
            document
              .getElementById("js-kraftyNestInformation")
              ?.getBoundingClientRect().top ?? null
        );

        await page.evaluate(SCRIPTS.manuscriptCheck);

        return page.evaluate((top) => {
          const panel = document.getElementById("js-kraftyNestInformation");
          const screen = document.getElementById("js-kraftySquintScreen");
          return {
            before: top,
            after: panel ? panel.getBoundingClientRect().top : null,
            panelPosition: panel ? getComputedStyle(panel).position : "",
            screenPosition: screen ? getComputedStyle(screen).position : "",
            filter: screen ? getComputedStyle(screen).backdropFilter : "",
          };
        }, before);
      }
    );

    assert.strictEqual(seen.panelPosition, "fixed");
    assert.strictEqual(
      Math.round(Number(seen.after)),
      Math.round(Number(seen.before)),
      "a panel is fixed to the viewport and must stay where it was"
    );
    assert.strictEqual(seen.screenPosition, "fixed");
    assert.match(seen.filter, /blur/);
  });

  await t.test("a fixed height does not throw the next block sideways", async () => {
    const seen = await withPage(
      { html: PAGE, checkers: ["manuscriptCheck"], width: 900, height: 700 },
      async (page) =>
        page.evaluate(() => {
          /**
           * @param {string} id
           */
          const rect = (id) => {
            const el = document.getElementById(id);
            const box = el ? el.getBoundingClientRect() : null;

            return box ? { top: box.top, left: box.left, bottom: box.bottom } : null;
          };
          const cols = document.getElementById("cols");
          const colsStyle = cols ? getComputedStyle(cols) : null;

          return {
            a: rect("band-a"),
            b: rect("band-b"),
            columnCount: colsStyle ? colsStyle.columnCount : "",
            columnWidth: colsStyle ? colsStyle.columnWidth : "",
          };
        })
    );

    assert.ok(seen.a && seen.b);
    assert.ok(
      seen.b.top >= seen.a.bottom - 1,
      `the next block should sit under the first, ${JSON.stringify(seen.a)} then ${JSON.stringify(seen.b)}`
    );
    assert.ok(
      Math.abs(seen.b.left - seen.a.left) < 2,
      `the next block should share the column, ${JSON.stringify(seen.a)} then ${JSON.stringify(seen.b)}`
    );
    assert.strictEqual(seen.columnCount, "auto");
    assert.strictEqual(seen.columnWidth, "auto");
  });

  await t.test("a named grid area stacks, and a shut row stays shut", async () => {
    const seen = await withPage(
      { html: PAGE, checkers: ["manuscriptCheck"], width: 900, height: 700 },
      async (page) =>
        page.evaluate(() => {
          /**
           * @param {string} id
           */
          const rect = (id) => {
            const el = document.getElementById(id);
            const box = el ? el.getBoundingClientRect() : null;

            return box ? { top: box.top, left: box.left, bottom: box.bottom, height: box.height } : null;
          };
          /**
           * @param {string} id
           */
          const tracks = (id) => {
            const el = document.getElementById(id);
            return el ? getComputedStyle(el).gridTemplateColumns.split(" ").filter(Boolean).length : 0;
          };

          return {
            side: rect("areas-side"),
            main: rect("areas-main"),
            ad: rect("areas-ad"),
            areaTracks: tracks("areas"),
            left: rect("placed-a"),
            right: rect("placed-b"),
            placedTracks: tracks("placed"),
            first: rect("gflow-a"),
            second: rect("gflow-b"),
            flowTracks: tracks("gflow"),
            shut: rect("shut"),
            shutRows: (() => {
              const el = document.getElementById("shut");
              return el ? getComputedStyle(el).gridTemplateRows : "";
            })(),
          };
        })
    );

    assert.ok(seen.side && seen.main && seen.ad && seen.left && seen.right && seen.first && seen.second && seen.shut);
    assert.strictEqual(seen.areaTracks, 1);
    assert.strictEqual(seen.placedTracks, 1);
    assert.strictEqual(seen.flowTracks, 1);
    assert.ok(
      seen.main.top >= seen.side.bottom - 1 && Math.abs(seen.main.left - seen.side.left) < 2,
      `named areas should stack, ${JSON.stringify(seen.side)} then ${JSON.stringify(seen.main)}`
    );
    assert.ok(
      seen.ad.top >= seen.main.bottom - 1 && Math.abs(seen.ad.left - seen.main.left) < 2,
      `the third area should follow in the same column, ${JSON.stringify(seen.main)} then ${JSON.stringify(seen.ad)}`
    );
    assert.ok(
      seen.right.top >= seen.left.bottom - 1 && Math.abs(seen.right.left - seen.left.left) < 2,
      `an explicit second column should join the first, ${JSON.stringify(seen.left)} then ${JSON.stringify(seen.right)}`
    );
    assert.ok(
      seen.second.top >= seen.first.bottom - 1 && Math.abs(seen.second.left - seen.first.left) < 2,
      `column flow should run downward, ${JSON.stringify(seen.first)} then ${JSON.stringify(seen.second)}`
    );
    assert.ok(seen.shut.height < 8, `a 0fr row should stay shut, got ${seen.shut.height}`);
    assert.ok(seen.shutRows.startsWith("0"), `the shut row should stay 0fr, got ${seen.shutRows}`);
  });

  await t.test("a short box does not cover the next line", async () => {
    const seen = await withPage(
      { html: PAGE, checkers: ["manuscriptCheck"], width: 900, height: 700 },
      async (page) =>
        page.evaluate(() => {
          /**
           * @param {string} id
           */
          const rect = (id) => {
            const el = document.getElementById(id);
            const box = el ? el.getBoundingClientRect() : null;

            return box ? { top: box.top, bottom: box.bottom, width: box.width } : null;
          };
          const bird = document.getElementById("bird");

          return {
            birdWidth: bird ? getComputedStyle(bird).width : "",
            icon: rect("icon"),
            under: rect("under"),
            line: rect("spill-line"),
            after: rect("after-spill"),
          };
        })
    );

    assert.ok(Number.parseFloat(seen.birdWidth) < 40, `an icon keeps its size, got ${seen.birdWidth}`);
    assert.ok(seen.icon && seen.under && seen.line && seen.after);
    assert.ok(
      seen.under.top >= seen.icon.bottom - 1,
      `the line under an icon should clear it, ${JSON.stringify(seen.icon)} then ${JSON.stringify(seen.under)}`
    );
    assert.ok(
      seen.after.top >= seen.line.bottom - 1,
      `the next line should clear a short bar, ${JSON.stringify(seen.line)} then ${JSON.stringify(seen.after)}`
    );
  });

  await t.test("a row opens when the column makes it too short, a closed clip stays closed", async () => {
    const seen = await withPage(
      { html: PAGE, checkers: ["manuscriptCheck"], width: 900, height: 700 },
      async (page) =>
        page.evaluate(() => {
          /**
           * @param {string} id
           */
          const rect = (id) => {
            const el = document.getElementById(id);
            const box = el ? el.getBoundingClientRect() : null;

            return box ? { top: box.top, bottom: box.bottom, height: box.height } : null;
          };
          return {
            rowA: rect("row-a"),
            rowB: rect("row-b"),
            after: rect("after-row"),
            clip: rect("clip"),
          };
        })
    );

    assert.ok(seen.rowA && seen.rowB && seen.after && seen.clip);
    assert.ok(
      seen.rowB.top >= seen.rowA.bottom - 1,
      `the second item should sit under the first, ${JSON.stringify(seen.rowA)} then ${JSON.stringify(seen.rowB)}`
    );
    assert.ok(
      seen.after.top >= seen.rowB.bottom - 1,
      `the next line should clear the row, ${JSON.stringify(seen.rowB)} then ${JSON.stringify(seen.after)}`
    );
    assert.ok(seen.clip.height < 40, `a box that already clipped should stay short, got ${seen.clip.height}`);
  });

  await t.test("a stage shrinks to the picture it holds", async () => {
    const seen = await withPage(
      { html: PAGE, checkers: ["manuscriptCheck"], width: 900, height: 700 },
      async (page) =>
        page.evaluate(() => {
          /**
           * @param {string} id
           */
          const rect = (id) => {
            const el = document.getElementById(id);
            const box = el ? el.getBoundingClientRect() : null;

            return box ? { top: box.top, bottom: box.bottom, height: box.height } : null;
          };

          return { stage: rect("stage"), body: rect("stage-body"), after: rect("after-stage") };
        })
    );

    assert.ok(seen.stage && seen.body && seen.after);
    assert.ok(seen.stage.height < 160, `the stage should drop to the picture, got ${seen.stage.height}`);
    assert.ok(
      seen.after.top >= seen.body.bottom - 1 && seen.after.top < seen.body.bottom + 80,
      `the next line should follow the picture, ${JSON.stringify(seen.body)} then ${JSON.stringify(seen.after)}`
    );
  });

  await t.test("a bar pinned on scroll stays in the column", async () => {
    const seen = await withPage(
      { html: PAGE, checkers: ["manuscriptCheck"], width: 900, height: 700 },
      async (page) => {
        const during = await page.evaluate(async () => {
          const follow = document.getElementById("follow");
          const under = document.getElementById("under-follow");
          const drawer = document.getElementById("drawer");

          if (!follow || !under || !drawer) {
            return null;
          }

          follow.classList.add("stuck");
          await new Promise((resolve) => {
            requestAnimationFrame(() => resolve(undefined));
          });
          under.scrollIntoView();
          const box = under.getBoundingClientRect();
          const x = Math.min(Math.max(box.left + 8, 8), window.innerWidth - 8);
          const y = Math.min(Math.max(box.top + 8, 8), window.innerHeight - 8);
          const hit = document.elementFromPoint(x, y);

          return {
            position: getComputedStyle(follow).position,
            covered: hit !== under && !under.contains(hit),
            drawerLeft: drawer.getBoundingClientRect().left,
          };
        });

        await page.evaluate(SCRIPTS.manuscriptCheck);

        const after = await page.evaluate(() => {
          const follow = document.getElementById("follow");

          return {
            position: follow ? getComputedStyle(follow).position : "",
            pin: follow ? follow.hasAttribute("data-krafty-manuscript-pin") : true,
            inline: follow ? follow.style.position : "missing",
          };
        });

        return { during, after };
      }
    );

    assert.ok(seen.during);
    assert.strictEqual(seen.during.position, "static");
    assert.strictEqual(seen.during.covered, false);
    assert.ok(
      seen.during.drawerLeft < -100,
      `an off-screen drawer should stay off screen, got ${seen.during.drawerLeft}`
    );
    assert.deepStrictEqual(seen.after, { position: "fixed", pin: false, inline: "" });
  });

  await t.test("undoes what else a page does to its words", async () => {
    const seen = await withPage(
      {
        html: DRESSED,
        checkers: ["manuscriptCheck"],
        width: 900,
        height: 700,
      },
      async (page) => {
        await page.focus("#focus");
        await page.keyboard.press("Shift");
        /* The fade is over in 0.01ms once it starts, and on a busy machine it
           can take more than a couple of frames to start. */
        await page.evaluate(async () => {
          await Promise.all(
            document.getAnimations().map((animation) => animation.finished)
          );
          await new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve))
          );
        });

        return page.evaluate(() => {
          /**
           * @param {string} id
           */
          const get = (id) => {
            const el = document.getElementById(id);
            if (!el) throw new Error(`no #${id}`);
            return el;
          };
          /**
           * @param {string} id
           */
          const rect = (id) => {
            const { left, top, bottom, height } = get(id).getBoundingClientRect();
            return { left, top, bottom, height };
          };
          /**
           * @param {string} id
           * @param {string[]} names
           */
          const styles = (id, names) => {
            const cs = getComputedStyle(get(id));
            return Object.fromEntries(names.map((name) => [name, cs.getPropertyValue(name)]));
          };
          const body = getComputedStyle(document.body);
          const cap = getComputedStyle(get("cap"), "::first-letter");

          const result = {
            root: getComputedStyle(document.documentElement).writingMode,
            body: {
              position: body.position,
              transform: body.transform,
              filter: body.filter,
              border: body.borderTopWidth,
              spacing: body.letterSpacing,
              before: getComputedStyle(document.body, "::before").content,
              left: document.body.getBoundingClientRect().left,
            },
            fill: styles("gradient", ["-webkit-text-fill-color"]),
            zero: [rect("zero-a"), rect("zero-b")],
            wide: rect("wide-a").height,
            moved: { ...styles("moved", ["translate", "rotate", "scale"]), left: rect("moved").left },
            cap: { size: cap.fontSize, color: cap.color, float: cap.cssFloat },
            line: getComputedStyle(get("cap"), "::first-line").color,
            link: getComputedStyle(get("linked-a")).color,
            swap: [rect("swap-a").top, rect("swap-b").top],
            rows: rect("rows-a").height,
            square: rect("square").height,
            fade: styles("fade", ["opacity"]).opacity,
            type: styles("type", [
              "font-style",
              "font-variant-caps",
              "font-stretch",
              "font-feature-settings",
              "-webkit-text-stroke-width",
              "text-emphasis-style",
              "text-align-last",
              "text-combine-upright",
              "vertical-align",
              "word-break",
            ]),
            effect: styles("effect", [
              "filter",
              "backdrop-filter",
              "mix-blend-mode",
              "mask-image",
              "zoom",
              "outline-style",
              "transition-duration",
              "-webkit-box-reflect",
            ]),
            sup: styles("sup", ["vertical-align"])["vertical-align"],
            stress: styles("stress", ["font-style"])["font-style"],
            indent: styles("indent", ["text-indent"])["text-indent"],
            focus: styles("focus", ["outline-style"])["outline-style"],
            part: styles("part", ["mask-image"])["mask-image"],
            outlined: "",
          };

          document.body.classList.add("kraftyOutlineChecker");
          result.outlined = styles("effect", ["outline-style"])["outline-style"];
          return result;
        });
      }
    );

    assert.strictEqual(seen.root, "horizontal-tb");
    assert.deepStrictEqual(seen.body, {
      position: "static",
      transform: "none",
      filter: "none",
      border: "0px",
      spacing: "normal",
      before: "none",
      left: 0,
    });
    assert.strictEqual(seen.fill["-webkit-text-fill-color"], "rgb(26, 26, 26)");
    assert.ok(seen.zero[0].height > 20, "a zero basis should not flatten the line");
    assert.ok(seen.zero[1].top >= seen.zero[0].bottom - 1, "flex items should not overlap");
    assert.ok(seen.wide < 60, `a width basis should not become a height, got ${seen.wide}`);
    assert.deepStrictEqual(seen.moved, { translate: "none", rotate: "none", scale: "none", left: 24 });
    assert.deepStrictEqual(seen.cap, { size: "18px", color: "rgb(26, 26, 26)", float: "none" });
    assert.strictEqual(seen.line, "rgb(26, 26, 26)");
    assert.strictEqual(seen.link, "rgb(6, 69, 173)");
    assert.ok(seen.swap[0] < seen.swap[1], "items should follow the source order");
    assert.ok(seen.rows < 60, `a fixed row should drop to its text, got ${seen.rows}`);
    assert.ok(seen.square < 60, `a ratio should not hold a height, got ${seen.square}`);
    assert.strictEqual(seen.fade, "1", "text that fades in should be readable");
    assert.deepStrictEqual(seen.type, {
      "font-style": "normal",
      "font-variant-caps": "normal",
      "font-stretch": "100%",
      "font-feature-settings": "normal",
      "-webkit-text-stroke-width": "0px",
      "text-emphasis-style": "none",
      "text-align-last": "auto",
      "text-combine-upright": "none",
      "vertical-align": "baseline",
      "word-break": "normal",
    });
    assert.deepStrictEqual(seen.effect, {
      filter: "none",
      "backdrop-filter": "none",
      "mix-blend-mode": "normal",
      "mask-image": "none",
      zoom: "1",
      "outline-style": "none",
      "transition-duration": "0s",
      "-webkit-box-reflect": "none",
    });

    /* Left as they are: these carry meaning, or are not the skin's. */
    assert.strictEqual(seen.sup, "super");
    assert.strictEqual(seen.stress, "italic");
    assert.strictEqual(seen.indent, "-9999px");
    assert.notStrictEqual(seen.focus, "none", "the focus ring should stay");
    assert.ok(seen.part.includes("#m"), "a drawing keeps its own mask");
    assert.strictEqual(seen.outlined, "solid", "the outline checker should still draw");
  });

  await t.test("leaves nothing behind when toggled off", async () => {
    const after = await withPage(
      { html: PAGE, checkers: ["manuscriptCheck"], width: 900, height: 700 },
      async (page) => {
        await page.evaluate(SCRIPTS.manuscriptCheck);

        return page.evaluate(() => ({
          bodyClass: document.body.classList.contains("kraftyManuscriptChecker"),
          rootClass: document.documentElement.classList.contains(
            "kraftyManuscriptRoot"
          ),
          flow: document.querySelector("[data-krafty-manuscript-flow]") !== null,
          away: document.querySelector("[data-krafty-manuscript-away]") !== null,
          hold: document.querySelector("[data-krafty-manuscript-hold]") !== null,
          grow: document.querySelector("[data-krafty-manuscript-grow]") !== null,
          fit: document.querySelector("[data-krafty-manuscript-fit]") !== null,
          clip: document.querySelector("[data-krafty-manuscript-clip]") !== null,
          pin: document.querySelector("[data-krafty-manuscript-pin]") !== null,
          bar: (() => {
            const el = document.getElementById("bar");
            return el ? getComputedStyle(el).position : "";
          })(),
          lead: (() => {
            const el = document.getElementById("lead");
            return el ? getComputedStyle(el).color : "";
          })(),
        }));
      }
    );

    assert.deepStrictEqual(
      {
        bodyClass: after.bodyClass,
        rootClass: after.rootClass,
        flow: after.flow,
        away: after.away,
        hold: after.hold,
        grow: after.grow,
        fit: after.fit,
        clip: after.clip,
        pin: after.pin,
        bar: after.bar,
      },
      {
        bodyClass: false,
        rootClass: false,
        flow: false,
        away: false,
        hold: false,
        grow: false,
        fit: false,
        clip: false,
        pin: false,
        bar: "fixed",
      }
    );
    assert.strictEqual(after.lead, "rgb(255, 255, 255)");
  });
});
