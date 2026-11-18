const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const { chromium } = require(
  process.env.PLAYWRIGHT_MODULE ||
    "playwright",
);
const root = path.resolve(__dirname, "..");
const out = process.env.OUTPUT_DIR || path.join(root, ".test-output/jpeg");
fs.mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const ctx = await browser.newContext({
      offline: true,
      acceptDownloads: true,
      viewport: { width: 1200, height: 900 },
    });
    const p = await ctx.newPage();
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(
      pathToFileURL(
        path.join(root, require("./helpers/release.cjs").relativeArtifact),
      ).href,
    );
    const fixture = JSON.parse(
      fs.readFileSync(
        path.join(root, "tests/fixtures/rc4/20-teams-30-produkte.json"),
      ),
    );
    await p.evaluate((data) => UTGStorage.restore(data), fixture);
    await p.reload();
    await p.locator("#utg-nav button").nth(3).click();
    const team = fixture.v2.teams[0];
    await p.locator("#model-view").selectOption("team:" + team.id);
    await p.locator("#utg-responsibility-switch input").check();
    await p.locator('[data-layer="safe"]').check();
    await p.locator('[data-layer="pipeline"]').check();
    // Capture the actual SVG input for checks and an inspectable preview.
    await p.evaluate(() => {
      window.jpegInputs = [];
      const serialize = XMLSerializer.prototype.serializeToString;
      XMLSerializer.prototype.serializeToString = function (node) {
        window.jpegInputs.push(node.outerHTML);
        return serialize.call(this, node);
      };
    });
    await p.evaluate(() => {
      document.querySelector(
        "#model-content .app-description-text",
      ).textContent =
        "Vollständiges Prüfkriterium mit Umlauten äöü und Sonderzeichen < > &. ".repeat(
          12,
        ) + "ENDE-DES-KRITERIUMS";
    });
    const before = await p.evaluate(() =>
      JSON.stringify(UTGStorage.snapshot()),
    );
    async function download(name) {
      const event = p.waitForEvent("download", { timeout: 60000 });
      await p.locator("#utg-export-jpeg").click();
      const result = await event;
      await result.saveAs(path.join(out, name));
      assert(result.suggestedFilename().endsWith(".jpg"));
      const bytes = fs.readFileSync(path.join(out, name));
      assert.equal(bytes[0], 255);
      assert.equal(bytes[1], 216);
      assert(bytes.length > 50000);
      await p.waitForFunction(
        () => !document.getElementById("utg-export-jpeg").disabled,
      );
      const dimensions = await p.evaluate(async (bytes) => {
        const img = new Image();
        img.src = "data:image/jpeg;base64," + bytes;
        await img.decode();
        const c = document.createElement("canvas");
        c.width = img.width;
        c.height = img.height;
        const cx = c.getContext("2d");
        cx.drawImage(img, 0, 0);
        const pixels = cx.getImageData(0, 0, c.width, c.height).data;
        let dark = 0;
        for (let i = 0; i < pixels.length; i += 4)
          if (pixels[i] < 180 && pixels[i + 1] < 180 && pixels[i + 2] < 180)
            dark++;
        return { width: img.width, height: img.height, dark };
      }, bytes.toString("base64"));
      assert.equal(dimensions.width, 4000);
      assert(dimensions.dark > 20000);
      return dimensions;
    }
    const teamImage = await download("team.jpg");
    let input = await p.evaluate(() => jpegInputs.at(-1));
    assert(input.includes("ENDE-DES-KRITERIUMS"));
    assert(!input.includes("-webkit-line-clamp:2"));
    assert(input.includes(team.name));
    assert(input.includes(require("./helpers/release.cjs").release.label));
    assert(input.includes("SAFe-Events entlang"));
    assert(input.includes("SAFe Continuous Delivery Pipeline"));
    assert(input.includes("utg-task-responsibilities"));
    assert(!input.includes("<button"));
    assert.equal(
      await p.evaluate(() => JSON.stringify(UTGStorage.snapshot())),
      before,
    );
    assert.equal(await p.locator("[data-jpeg-export]").count(), 0);
    await p.locator('[data-layer="safe"]').uncheck();
    await p.locator('[data-layer="pipeline"]').uncheck();
    await p.locator("#model-view").selectOption("all");
    const allImage = await download("all.jpg");
    input = await p.evaluate(() => jpegInputs.at(-1));
    assert(!input.includes("SAFe-Events entlang"));
    assert(!input.includes("utg-task-responsibilities"));
    await p.setViewportSize({ width: 390, height: 700 });
    const narrowImage = await download("all-narrow.jpg");
    assert.deepEqual(narrowImage, allImage);
    await p.locator("#model-view").selectOption("reference");
    await p.locator("#utg33extended").click();
    await download("reference-steering.jpg");
    // Oversize model fails explicitly, restores the button, and leaves no temporary DOM.
    await p.evaluate(() => {
      document.querySelector("#model-content").style.minHeight = "17000px";
    });
    await p.locator("#utg-export-jpeg").click();
    await p
      .getByRole("status")
      .filter({ hasText: "Export fehlgeschlagen" })
      .waitFor();
    assert.equal(await p.locator("[data-jpeg-export]").count(), 0);
    assert.equal(await p.locator("#utg-export-jpeg").isEnabled(), true);
    assert.deepEqual(errors, []);
    fs.writeFileSync(
      path.join(out, "summary.json"),
      JSON.stringify(
        {
          teamImage,
          allImage,
          errors,
          passed: [
            "offline JPEG team with active layers and responsibilities",
            "valid nonblank 4000px JPEG",
            "unchanged configuration",
          "complete long criterion and special characters",
          "identical export at 1200px and 390px viewport widths",
          "reference view in steering mode",
            "hidden layers omitted",
            "ART overall view",
            "oversize explicit failure and cleanup",
          ],
        },
        null,
        2,
      ),
    );
    console.log("PASS JPEG export", teamImage, allImage);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
