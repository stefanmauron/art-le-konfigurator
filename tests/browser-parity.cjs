// Compare actual RC6 and RC7 viewports; normalize release badge and transient import toast only.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  crypto = require("node:crypto"),
  { pathToFileURL } = require("node:url");
const { chromium } = require(
  process.env.PLAYWRIGHT_MODULE ||
    "playwright",
);
const root = path.resolve(__dirname, ".."),
  out = process.env.OUTPUT_DIR || path.join(root, ".test-output/browser-parity"),
  fixture = JSON.parse(
    fs.readFileSync(
      path.join(
        root,
        "tests/fixtures/rc4/20-teams-30-produkte.json",
      ),
    ),
  ),
  files = [
    path.join(root, "tests/fixtures/reference/UTG-LE_Operating_Model_v3.16_RC6.html"),
    require("./helpers/release.cjs").artifact,
  ];
fs.mkdirSync(out, { recursive: true });
const report = {
  normalizations: ["release badge text", "transient import toast hidden"],
  files: files.map((f) => ({
    file: path.relative(root, f),
    sha256: crypto
      .createHash("sha256")
      .update(fs.readFileSync(f))
      .digest("hex"),
  })),
  checks: [],
  errors: [],
};
(async () => {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--force-color-profile=srgb"],
  });
  try {
    const pages = [];
    for (const file of files) {
      const c = await browser.newContext({
        offline: true,
        reducedMotion: "reduce",
        viewport: { width: 1440, height: 1000 },
      });
      await c.addInitScript(() => {
        const NativeDate = Date;
        globalThis.Date = class extends NativeDate {
          constructor(...args) {
            super(...(args.length ? args : [1794988800000]));
          }
          static now() {
            return 1794988800000;
          }
        };
      });
      const p = await c.newPage();
      p.on("pageerror", (e) => report.errors.push(e.message));
      p.on("dialog", (d) => d.accept());
      await p.goto(pathToFileURL(file).href);
      await p
        .locator("#import")
        .setInputFiles({
          name: "fixture.json",
          mimeType: "application/json",
          buffer: Buffer.from(JSON.stringify(fixture)),
        });
      await Promise.all([
        p.waitForNavigation(),
        p
          .getByRole("button", {
            name: "Konfiguration importieren",
            exact: true,
          })
          .click(),
      ]);
      await p.waitForFunction(() => !!window.UTGFlowStandardUI);
      await p.evaluate(() => document.fonts.ready);
      await p
        .locator(".app-version-trigger")
        .evaluate((e) => (e.textContent = "Versionsvergleich"));
      await p.addStyleTag({
        content: "#utg-save-feedback {visibility:hidden!important}",
      });
      pages.push(p);
    }
    for (const width of [1440, 390]) {
      for (const p of pages) await p.setViewportSize({ width, height: 1000 });
      for (let tab = 0; tab < 5; tab++) {
        for (const p of pages) {
          await p.locator("#utg-nav button").nth(tab).click();
          if (tab === 2)
            await p.locator("#v3team").selectOption(fixture.v2.teams[4].id);
          if (tab === 3)
            await p
              .locator("#model-view")
              .selectOption("team:" + fixture.v2.teams[4].id);
          await p.evaluate(() => window.scrollTo(0, 0));
        }
        const text = await Promise.all(
          pages.map((p) => p.locator("body").innerText()),
        );
        assert.equal(text[1], text[0], `Visible text ${width}/${tab}`);
        const images = [];
        for (const [i, p] of pages.entries())
          images.push(
            await p.screenshot({
              path: path.join(out, `${width}-tab-${tab}-RC${i + 6}.png`),
              animations: "disabled",
              caret: "hide",
            }),
          );
        assert(images[1].equals(images[0]), `Pixel difference ${width}/${tab}`);
        report.checks.push({ width, tab, textEqual: true, pngEqual: true });
        console.log("PASS visual " + width + "/" + tab);
      }
    }
    assert.deepEqual(report.errors, []);
    report.passed = true;
    report.browser = browser.version();
  } finally {
    await browser.close();
    fs.writeFileSync(
      path.join(out, "summary.json"),
      JSON.stringify(report, null, 2) + "\n",
    );
  }
})().catch((e) => {
  report.passed = false;
  report.failure = e.stack;
  fs.writeFileSync(
    path.join(out, "summary.json"),
    JSON.stringify(report, null, 2) + "\n",
  );
  console.error(e);
  process.exitCode = 1;
});
