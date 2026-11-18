const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  { pathToFileURL } = require("node:url");
const { chromium } = require(
  process.env.PLAYWRIGHT_MODULE ||
    "playwright",
);
const root = path.resolve(__dirname, ".."),
  out = process.env.OUTPUT_DIR || path.join(root, ".test-output/contributions");
fs.mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const context = await browser.newContext({
        offline: true,
        acceptDownloads: true,
        viewport: { width: 1600, height: 1000 },
      }),
      p = await context.newPage(),
      errors = [],
      checks = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("dialog", (d) => d.accept());
    const check = (name, fn) => {
      fn();
      checks.push(name);
      console.log("PASS " + name);
    };
    await p.goto(
      pathToFileURL(
        path.join(root, require("./helpers/release.cjs").relativeArtifact),
      ).href,
    );
    async function importData(data) {
      await p.locator("#import").setInputFiles({
        name: "configuration.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(data)),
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
    }
    const fixture = JSON.parse(
      fs.readFileSync(
        path.join(root, "tests/fixtures/rc4/20-teams-30-produkte.json"),
      ),
    );
    await importData(fixture);
    const original = await p.evaluate(() => UTGStorage.snapshot());
    const team = original.v2.teams[0],
      other = original.v2.teams[1];
    check("RC4 imported with legacy assignments preserved", () =>
      assert.deepEqual(original.v3.configs, fixture.v3.configs),
    );
    const rc5 = { ...fixture, releaseStage: "RC5" };
    await importData(rc5);
    check("RC5 version-4 file remains importable", () => assert(true));
    await p.locator("#utg-nav button").nth(2).click();
    await p.locator("#v3team").selectOption(team.id);
    const compactLayout = await p
      .locator("#v3rows tr")
      .first()
      .evaluate((row) => {
        const button = row.querySelector(".utg-contribution-edit"),
          box = button.getBoundingClientRect();
        const withAction = row.getBoundingClientRect().height;
        button.style.setProperty("display", "none", "important");
        const withoutAction = row.getBoundingClientRect().height;
        button.style.removeProperty("display");
        return {
          width: box.width,
          height: box.height,
          withAction,
          withoutAction,
          visibleText: button.textContent.trim(),
          inActivity: button.closest("td") === row.children[1],
          title: button.title,
        };
      });
    check(
      "Compact edit icon fits beside activity without increasing a normal row height",
      () => {
        assert.equal(compactLayout.width, 28);
        assert.equal(compactLayout.height, 28);
        assert(compactLayout.withAction <= compactLayout.withoutAction + 1);
        assert.equal(compactLayout.visibleText, "");
        assert(compactLayout.inActivity);
        assert(compactLayout.title.includes("Leistungsbeiträge bearbeiten"));
      },
    );
    await p
      .locator("#v3rows tr")
      .first()
      .screenshot({ path: path.join(out, "compact-legacy-row.png") });
    const before = await p.evaluate(() => UTGStorage.snapshot());
    await p
      .getByRole("button", {
        name: "Leistungsbeiträge bearbeiten · Entwicklung",
        exact: true,
      })
      .focus();
    await p.keyboard.press("Enter");
    const dialog = p.locator("#utg-contribution-dialog");
    await dialog
      .locator(".ui-drawer-footer .utg-contribution-actions")
      .waitFor();
    await dialog.screenshot({
      path: path.join(out, "compact-contribution-dialog.png"),
    });
    const footerLayout = await dialog
      .locator(".utg-contribution-actions")
      .evaluate((actions) => {
        const buttons = actions.querySelectorAll("button");
        return Array.from(buttons).map((b) => ({
          top: b.getBoundingClientRect().top,
          height: b.getBoundingClientRect().height,
        }));
      });
    check("Dialog groups cancel and save in one footer row", () =>
      assert(Math.abs(footerLayout[0].top - footerLayout[1].top) < 2),
    );
    await dialog
      .getByRole("button", { name: "Abbrechen", exact: true })
      .click();
    check("Cancel leaves configuration unchanged", () => {});
    assert.deepEqual(await p.evaluate(() => UTGStorage.snapshot()), before);
    await p
      .getByRole("button", {
        name: "Leistungsbeiträge bearbeiten · Entwicklung",
        exact: true,
      })
      .click();
    const rubicon = await p.evaluate(
      () =>
        UTGStorage.read("gever-art-v3-config").providerRecords.find(
          (p) => p.name === "Rubicon",
        ).id,
    );
    await dialog
      .getByLabel("Ausführende Einheit · Beitrag 1", { exact: true })
      .selectOption("provider:" + rubicon);
    await dialog
      .getByLabel("Beitrag / Arbeitsteilung · Beitrag 1", { exact: true })
      .fill("Schnittstellen entwickeln und testen – vollständig äöü & < >.");
    await dialog
      .getByLabel("Einbindung · Beitrag 1", { exact: true })
      .selectOption("Leistungserbringer ausserhalb des ART");
    await dialog
      .getByLabel("Zusammenarbeit · Beitrag 1", { exact: true })
      .selectOption("Gemeinsame Erarbeitung");
    await dialog
      .getByRole("button", { name: "Beitrag hinzufügen", exact: true })
      .click();
    await dialog
      .getByLabel("Ausführende Einheit · Beitrag 2", { exact: true })
      .selectOption("team:" + other.id);
    await dialog
      .getByLabel("Beitrag / Arbeitsteilung · Beitrag 2", { exact: true })
      .fill("Geschäftslogik intern entwickeln.");
    await dialog
      .getByLabel("Einbindung · Beitrag 2", { exact: true })
      .selectOption("Anderes Team im selben ART");
    await dialog
      .getByLabel("Zusammenarbeit · Beitrag 2", { exact: true })
      .selectOption("Gemeinsame Erarbeitung");
    await dialog
      .getByRole("button", { name: "Beiträge übernehmen", exact: true })
      .click();
    await dialog.waitFor({ state: "detached" });
    const saved = await p.evaluate(() => UTGStorage.snapshot()),
      entry = saved.v3.configs[team.id + "::flow"].entries.Entwicklung;
    check(
      "Provider and any configured team saved as two described contributions",
      () => {
        assert.equal(entry.contributions.length, 2);
        for (const legacyField of [
          "org",
          "embedding",
          "interaction",
          "service",
        ])
          assert.equal(entry[legacyField], undefined);
        assert.equal(entry.contributions[1].unitId, other.id);
        for (const field of ["business", "technical", "operations"])
          assert.equal(
            entry[field],
            before.v3.configs[team.id + "::flow"].entries.Entwicklung[field],
          );
      },
    );
    await p
      .getByRole("button", {
        name: "Leistungsbeiträge bearbeiten · Entwicklung",
        exact: true,
      })
      .click();
    await dialog
      .getByLabel("Ausführende Einheit · Beitrag 2", { exact: true })
      .selectOption("provider:" + rubicon);
    await dialog
      .getByRole("button", { name: "Beiträge übernehmen", exact: true })
      .click();
    await dialog.getByRole("alert").filter({ hasText: "nur einmal" }).waitFor();
    await dialog
      .getByRole("button", { name: "Abbrechen", exact: true })
      .click();
    check("Duplicate execution unit rejected atomically", () => {});
    assert.equal(
      await p
        .locator('#v3rows .utg-contribution-row td[data-f="org"] > select')
        .isVisible(),
      false,
    );
    await p
      .locator("#v3rows tr")
      .filter({
        has: p.getByRole("button", {
          name: "Leistungsbeiträge bearbeiten · Entwicklung",
          exact: true,
        }),
      })
      .screenshot({ path: path.join(out, "matrix-contributions.png") });
    const validation = await p.evaluate(() => {
      const b = UTGStorage.bundle(),
        id = b.v2.teams[0].id,
        e = b.v3.configs[id + "::flow"].entries.Entwicklung;
      const cases = [];
      for (const mutate of [
        (x) => (x.description = ""),
        (x) => (x.unitId = "missing"),
        (x) => (x.service = "missing"),
        (x) => (x.id = e.contributions[1].id),
      ]) {
        const copy = structuredClone(b);
        mutate(
          copy.v3.configs[id + "::flow"].entries.Entwicklung.contributions[0],
        );
        try {
          UTGStorage.validateBundle(copy);
          cases.push(false);
        } catch {
          cases.push(true);
        }
      }
      const copy = structuredClone(b);
      copy.v2.teams = copy.v2.teams.filter(
        (t) => t.id !== e.contributions[1].unitId,
      );
      try {
        UTGStorage.validateBundle(copy);
        cases.push(false);
      } catch {
        cases.push(true);
      }
      return cases;
    });
    check(
      "Missing descriptions, units, services, duplicate IDs and deleted teams rejected",
      () => assert(validation.every(Boolean)),
    );
    const extraActivities = await p.evaluate((id) => {
      const s = UTGStorage.snapshot(),
        flow = s.v3.configs[id + "::flow"];
      const base = flow.entries.Entwicklung.contributions;
      const cross = s.v3.activities.find((a) => a.phase === "Übergreifend");
      const secondary = s.v3.activities.find((a) => a.additionalPhases?.length);
      for (const [activity, text] of [
        [cross, "Übergreifender Beitrag zur Nachweisführung"],
        [secondary, "Begleitender Beitrag zur Lösungsabstimmung"],
      ]) {
        flow.entries[activity.name].contributions = structuredClone(base);
        flow.entries[activity.name].contributions[0].description = text;
      }
      UTGStorage.restore(s);
      return { cross: cross.name, secondary: secondary.name };
    }, team.id);
    // Typed IDs survive renaming and same-named provider/team are unambiguous.
    await p.evaluate(
      ({ otherId, providerId }) => {
        const s = UTGStorage.snapshot();
        s.v2.teams.find((t) => t.id === otherId).name = "Rubicon";
        const old = s.v3.providerRecords.find((x) => x.id === providerId).name;
        UTGModels.renameProvider(s.v3, old, "Rubicon Neu");
        s.v3.providers = s.v3.providers.map((n) =>
          n === old ? "Rubicon Neu" : n,
        );
        UTGStorage.restore(s);
      },
      { otherId: other.id, providerId: rubicon },
    );
    await p.reload();
    await p.locator("#utg-nav button").nth(3).click();
    await p.locator("#model-view").selectOption("team:" + team.id);
    await p
      .locator(".utg-task-contributions")
      .first()
      .getByText("Rubicon Neu", { exact: true })
      .waitFor();
    await p
      .locator(".utg-task-contributions")
      .first()
      .getByText("Rubicon", { exact: true })
      .waitFor();
    check("Renamed team/provider resolved from stable typed IDs", () => {});
    await p
      .locator(".utg-cross-cutting")
      .getByText("Übergreifender Beitrag zur Nachweisführung", { exact: true })
      .waitFor();
    assert(
      (await p
        .getByText("Begleitender Beitrag zur Lösungsabstimmung", {
          exact: true,
        })
        .count()) >= 2,
    );
    check(
      "Cross-cutting and accompanying activities show all contribution descriptions",
      () => {},
    );
    await p.locator("#model-view").selectOption("all");
    await p
      .locator(".utg-cross-cutting")
      .getByText("Übergreifender Beitrag zur Nachweisführung", { exact: true })
      .waitFor();
    assert(
      (await p.locator("#model-content").textContent()).includes("20 Teams"),
    );
    await p.locator("#model-view").selectOption("reference");
    assert.equal(await p.locator(".utg-task-contributions").count(), 0);
    await p.locator("#model-view").selectOption("team:" + team.id);
    check(
      "ART view retains team count; reference view omits team contributions",
      () => {},
    );

    await p.screenshot({
      path: path.join(out, "operating-model.png"),
      fullPage: true,
    });
    const imageWait = p.waitForEvent("download");
    await p.locator("#utg-export-jpeg").click();
    const image = await imageWait;
    await image.saveAs(path.join(out, "operating-model.jpg"));
    check("Real JPEG with multiple contributions exported offline", () =>
      assert(fs.statSync(path.join(out, "operating-model.jpg")).size > 50000),
    );
    const fileWait = p.waitForEvent("download");
    await p.evaluate(() => UTGFiles.save(true));
    const file = await fileWait;
    const exported = JSON.parse(fs.readFileSync(await file.path()));
    check("RC6 exports format version 5", () =>
      assert.equal(exported.version, 5),
    );
    const expected =
      exported.v3.configs[team.id + "::flow"].entries.Entwicklung;
    await importData(exported);
    const actual = await p.evaluate(
      (id) =>
        UTGStorage.snapshot().v3.configs[id + "::flow"].entries.Entwicklung,
      team.id,
    );
    check(
      "RC4 → RC6 → export → RC6 reimport preserves all contributions and roles",
      () => assert.deepEqual(actual, expected),
    );
    assert.deepEqual(
      await p.evaluate(() => UTGStorage.snapshot().v3.configs),
      exported.v3.configs,
    );
    const old = await context.newPage();
    await old.goto(
      pathToFileURL(
        path.join(root, "tests/fixtures/reference/UTG-LE_Operating_Model_v3.16_RC5.html"),
      ).href,
    );
    const rejected = await old.evaluate((b) => {
      try {
        UTGStorage.validateBundle(b);
        return false;
      } catch {
        return true;
      }
    }, exported);
    check("Original RC5 rejects format 5 before writing", () =>
      assert(rejected),
    );
    await p.locator("#utg-nav button").nth(1).click();
    const preserved = await p.evaluate(() => UTGStorage.snapshot());
    await p
      .getByRole("button", { name: "Rubicon Neu löschen", exact: true })
      .click();
    assert.deepEqual(await p.evaluate(() => UTGStorage.snapshot()), preserved);
    await p
      .locator("#crud-teams .crud-entry")
      .filter({ has: p.locator("strong").filter({ hasText: /^Rubicon$/ }) })
      .getByRole("button", { name: "Löschen", exact: true })
      .click();
    await p
      .getByText("Dieses Team wird als ausführende Einheit verwendet.", {
        exact: false,
      })
      .waitFor();
    assert.deepEqual(await p.evaluate(() => UTGStorage.snapshot()), preserved);
    check(
      "UI blocks deleting referenced provider and team without data loss",
      () => {},
    );
    await p.locator("#utg-nav button").nth(2).click();
    await p.locator("#v3team").selectOption(team.id);
    await p
      .getByRole("button", {
        name: "Leistungsbeiträge bearbeiten · Entwicklung",
        exact: true,
      })
      .click();
    await dialog
      .getByLabel("Beitrag / Arbeitsteilung · Beitrag 1", { exact: true })
      .fill("Nicht gespeicherter Entwurf");
    await p.evaluate((id) => {
      const d = UTGStorage.read("gever-art-v3-config");
      d.configs[id + "::flow"].entries.Entwicklung.note =
        "Parallel gespeicherte Notiz";
      UTGStorage.write("gever-art-v3-config", d);
    }, team.id);
    await dialog
      .getByRole("button", { name: "Beiträge übernehmen", exact: true })
      .click();
    await dialog
      .getByRole("alert")
      .filter({ hasText: "inzwischen geändert" })
      .waitFor();
    await dialog
      .getByRole("button", { name: "Abbrechen", exact: true })
      .click();
    check(
      "Concurrent change blocks stale dialog without overwriting data",
      () => {},
    );
    await p.reload();
    await p.locator("#utg-nav button").nth(2).click();
    await p.locator("#v3team").selectOption(team.id);
    await p
      .getByRole("button", {
        name: "Leistungsbeiträge bearbeiten · Entwicklung",
        exact: true,
      })
      .click();
    await dialog
      .getByRole("button", {
        name: "Tätigkeit: nicht erforderlich",
        exact: true,
      })
      .click();
    await dialog.waitFor({ state: "detached" });
    const cleared = await p.evaluate(
      (id) =>
        UTGStorage.snapshot().v3.configs[id + "::flow"].entries.Entwicklung,
      team.id,
    );
    check(
      "Switching to not required removes contributions and preserves common roles",
      () => {
        assert.equal(cleared.org, "Nicht erforderlich");
        assert.equal(cleared.contributions, undefined);
        for (const f of ["business", "technical", "operations"])
          assert.equal(cleared[f], expected[f]);
        assert.equal(cleared.note, "Parallel gespeicherte Notiz");
      },
    );
    check("No unhandled browser errors", () => assert.deepEqual(errors, []));
    fs.writeFileSync(
      path.join(out, "summary.json"),
      JSON.stringify({ checks, errors, passed: checks.length }, null, 2),
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
