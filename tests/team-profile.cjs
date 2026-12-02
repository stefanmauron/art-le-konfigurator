const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const crypto = require("node:crypto");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const { relativeArtifact, release } = require("./helpers/release.cjs");
const root = path.resolve(__dirname, "..");
const artifact = path.join(root, relativeArtifact);
const fixture = path.join(
  root,
  "tests/fixtures/team-profile-rc7.json",
);
const out =
  process.env.OUTPUT_DIR || path.join(root, ".test-output/team-profile");
const sha256 = (data) => crypto.createHash("sha256").update(data).digest("hex");

async function run() {
  const fixtureBytes = await fs.readFile(fixture);
  const original = JSON.parse(fixtureBytes);
  const team = original.v2.teams[0];
  const secondTeam = original.v2.teams[1];
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const checks = [];
  try {
    const context = await browser.newContext({
      offline: true,
      acceptDownloads: true,
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const check = (label) => {
      checks.push(label);
      console.log("PASS " + label);
    };
    const snapshot = () => page.evaluate(() => UTGStorage.snapshot());
    const profile = async (id = team.id) =>
      (await snapshot()).v2.teams.find((entry) => entry.id === id);
    const reloadWith = async (action) => {
      await Promise.all([page.waitForNavigation(), action()]);
      await page.waitForFunction(() => !!window.UTGFlowStandardUI);
    };
    const chooseFile = (data) =>
      page.locator("#import").setInputFiles({
        name: "configuration.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(data)),
      });
    const importData = async (data) => {
      await chooseFile(data);
      await reloadWith(() =>
        page
          .getByRole("button", {
            name: "Konfiguration importieren",
            exact: true,
          })
          .click(),
      );
    };
    const configure = () => page.locator("#utg-nav button").nth(1).click();
    const row = (name) =>
      page.locator("#crud-teams .crud-entry").filter({
        has: page.getByText(name, { exact: true }),
      });
    const drawer = page.locator("dialog.app-drawer[open]");
    const openTeam = async (name) => {
      await configure();
      await row(name).getByRole("button", { name: "Bearbeiten" }).click();
    };
    const save = () =>
      reloadWith(() =>
        drawer.getByRole("button", { name: "Übernehmen" }).click(),
      );
    const addGoal = async (value) => {
      await drawer.getByRole("button", { name: "Ziel hinzufügen" }).click();
      const field = drawer.locator("#crud-goal-list textarea").last();
      assert(await field.evaluate((node) => document.activeElement === node));
      await field.fill(value);
    };
    const placeholderMission =
      "\nFür Ämter liefern & <b>Abstimmung</b>\nMit Zeilenumbruch";
    const first = "Lieferzeiten verkürzen";
    const second = "Zugänglichkeit verbessern\nMesspunkt: Rückmeldungen";
    const third = "Freigabe koordinieren";
    await page.goto(pathToFileURL(artifact).href);
    await importData(original);
    assert.deepEqual(await profile(), team);
    assert.deepEqual(await profile(secondTeam.id), secondTeam);
    check("RC7 export with synthetic teams imports with team data intact");

    await openTeam(team.name);
    assert.equal(
      await drawer.getByLabel("Mission", { exact: true }).inputValue(),
      "",
    );
    await drawer
      .getByLabel("Mission", { exact: true })
      .fill(placeholderMission);
    await addGoal(first);
    await addGoal(second);
    await addGoal(third);
    await drawer
      .getByRole("button", { name: "Ziel 2 nach oben verschieben" })
      .press("Enter");
    await drawer
      .getByRole("button", { name: "Ziel 2 nach unten verschieben" })
      .press("Space");
    await drawer.getByRole("button", { name: "Ziel 2 entfernen" }).click();
    await addGoal("  ");
    await save();
    const expected = {
      ...team,
      mission: placeholderMission,
      goals: [second, first],
    };
    assert.deepEqual(await profile(), expected);
    assert.deepEqual(await profile(secondTeam.id), secondTeam);
    check(
      "Editing, keyboard reordering, deletion and saving preserve team identity and goal order",
    );

    await configure();
    const details = row(team.name).locator("details.crud-team-profile");
    assert.equal(await details.getAttribute("open"), null);
    await details.locator("summary").press("Enter");
    assert.equal(await details.locator("p").textContent(), placeholderMission);
    assert.deepEqual(
      await details.locator("li").allTextContents(),
      expected.goals,
    );
    assert.equal(await details.locator("b").count(), 0);
    check(
      "Collapsed team profile opens by keyboard and renders literal multiline text",
    );

    await page.setViewportSize({ width: 390, height: 844 });
    await openTeam(team.name);
    const bounds = await drawer.boundingBox();
    assert(bounds.x >= 0 && bounds.x + bounds.width <= 391);
    assert.equal(
      await drawer.getByLabel("Mission", { exact: true }).inputValue(),
      placeholderMission,
    );
    assert.deepEqual(
      await drawer
        .locator("#crud-goal-list textarea")
        .evaluateAll((fields) => fields.map((field) => field.value)),
      expected.goals,
    );
    await drawer
      .getByLabel("Ziel 1", { exact: true })
      .fill("Verworfener Entwurf");
    const discard = page.waitForEvent("dialog").then(async (dialog) => {
      assert.match(dialog.message(), /Ungespeicherte Änderungen verwerfen/);
      await dialog.accept();
    });
    await Promise.all([discard, drawer.locator("#crud-cancel").click()]);
    assert.deepEqual(await profile(), expected);
    check(
      "Mobile-width drawer reopens saved values and discards changes only after confirmation",
    );

    const exportData = async () => {
      const downloadPromise = page.waitForEvent("download");
      await page.evaluate(() => UTGFiles.save(true));
      const download = await downloadPromise;
      assert.equal(download.suggestedFilename(), release.exportFilename);
      const bytes = await fs.readFile(await download.path());
      return { bytes, data: JSON.parse(bytes) };
    };
    const { bytes: exportedBytes, data: exported } = await exportData();
    assert.equal(exported.releaseStage, release.stage);
    assert.equal(exported.version, 5);
    assert.deepEqual(
      exported.v2.teams.find((entry) => entry.id === team.id),
      expected,
    );

    await importData(original);
    assert.deepEqual(await profile(), team);
    await importData(exported);
    const { data: reexport } = await exportData();
    assert.deepEqual(reexport.v2, exported.v2);
    const { navigationEpoch: beforeEpoch, ...beforeV3 } = exported.v3;
    const { navigationEpoch: afterEpoch, ...afterV3 } = reexport.v3;
    assert.notEqual(beforeEpoch, afterEpoch);
    assert.deepEqual(afterV3, beforeV3);
    assert.deepEqual(reexport.organisations, exported.organisations);
    check(
      "Real JSON download and reimport preserve all teams, configuration and organisations",
    );

    for (const invalid of [
      { mission: {} },
      { goals: [3] },
      { goals: "Text" },
    ]) {
      const before = await snapshot();
      const payload = structuredClone(exported);
      Object.assign(
        payload.v2.teams.find((entry) => entry.id === team.id),
        invalid,
      );
      const rejected = page.waitForEvent("dialog").then(async (dialog) => {
        assert.match(
          dialog.message(),
          /Import fehlgeschlagen.*(?:Mission|Ziele)/,
        );
        await dialog.accept();
      });
      await Promise.all([rejected, chooseFile(payload)]);
      assert.deepEqual(await snapshot(), before);
    }
    check(
      "Invalid mission or goal types are rejected with the existing configuration intact",
    );

    const windowsExport = structuredClone(exported);
    const windowsProfile = windowsExport.v2.teams.find(
      (entry) => entry.id === team.id,
    );
    windowsProfile.mission = placeholderMission.replaceAll("\n", "\r\n");
    windowsProfile.goals = [
      second.replaceAll("\n", "\r\n"),
      first,
      "Ziel mit\rälterem Zeilenende",
    ];
    await importData(windowsExport);
    await openTeam(team.name);
    await drawer
      .getByRole("button", { name: "Ziel 1 nach unten verschieben" })
      .press("Enter");
    await drawer
      .getByLabel("Ziel 1", { exact: true })
      .fill("Erstes Ziel geändert");
    await save();
    const { data: reorderedExport } = await exportData();
    const reorderedProfile = reorderedExport.v2.teams.find(
      (entry) => entry.id === team.id,
    );
    assert.equal(reorderedProfile.mission, windowsProfile.mission);
    assert.deepEqual(reorderedProfile.goals, [
      "Erstes Ziel geändert",
      windowsProfile.goals[0],
      windowsProfile.goals[2],
    ]);
    check(
      "Moving and editing other goals preserves imported CRLF and CR text through export",
    );

    await openTeam(team.name);
    await drawer.getByLabel("Mission", { exact: true }).fill("");
    await drawer.getByRole("button", { name: "Ziel 1 entfernen" }).click();
    await drawer.getByRole("button", { name: "Ziel 1 entfernen" }).click();
    await drawer.getByRole("button", { name: "Ziel 1 entfernen" }).click();
    await save();
    assert.deepEqual(await profile(), team);
    await configure();
    assert.equal(await row(team.name).locator("details").count(), 0);
    await page.locator("#crud-add-team").click();
    await drawer
      .getByLabel("Name", { exact: true })
      .fill("Testteam ohne Profil");
    await save();
    const newTeam = (await snapshot()).v2.teams.find(
      (entry) => entry.name === "Testteam ohne Profil",
    );
    assert(newTeam);
    assert(
      !Object.hasOwn(newTeam, "mission") && !Object.hasOwn(newTeam, "goals"),
    );
    assert.deepEqual(errors, []);
    check("Mission and goals can be cleared and remain optional for new teams");

    await fs.mkdir(out, { recursive: true });
    await fs.writeFile(
      path.join(out, "summary.json"),
      JSON.stringify(
        {
          artifact: relativeArtifact,
          artifactSha256: sha256(await fs.readFile(artifact)),
          fixtureSha256: sha256(fixtureBytes),
          downloadSha256: sha256(exportedBytes),
          browser: browser.version(),
          checks,
          errors,
        },
        null,
        2,
      ) + "\n",
    );
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
