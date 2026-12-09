import { object, own, fail, catalogs, teamFields } from "./shared.js";
/** Known export schema and configurator validation boundary. */
import { initialize as storage } from "../../src/infrastructure/storage/browser-repository.js";
import { initialize as flow } from "../../src/domain/flow.js";
import { initialize as criteria } from "../../src/domain/flow-criteria.js";
import { initialize as standard } from "../../src/domain/flow-standard.js";
import { initialize as design } from "../../src/domain/design-criteria.js";

const app = { localStorage: {} };
flow(app);
standard(app);
criteria(app);
design(app);
storage(app);
const rootKeys =
  "format version appVersion releaseStage exported v2 v3 organisations";
const v3Keys =
  "schema products configs services activities policies product team providers updated flowSchema methodVersion flowGovernance migrations embeddingKinds providerRecords designCriteria teamDesignAssessments embeddings interactions legacyModels operatingModelVersion teamDesignCriteria flowCriteria agreementConfirmations teamContracts navigationEpoch modelVersion legacyArchive";
function keys(value, allowed, path) {
  if (!object(value)) fail(path + ": Objekt erwartet.");
  const allowedSet = new Set(allowed.split(" "));
  for (const k of Object.keys(value))
    if (!allowedSet.has(k))
      fail(
        path +
          "." +
          k +
          ": unbekanntes Feld. Für dieses Format muss das Werkzeug erweitert werden.",
      );
}
function safe(value, depth = 0) {
  if (depth > 80) fail("Datei ist zu tief verschachtelt.");
  if (value && typeof value === "object")
    for (const [k, v] of Object.entries(value)) {
      if (["__proto__", "constructor", "prototype"].includes(k))
        fail("Unzulässiger Schlüssel: " + k);
      safe(v, depth + 1);
    }
}
const itemKeys = {
  products: "id name description wikiUrl",
  services: "id name provider embedding interaction model",
  activities: "id name phase type description service additionalPhases",
  designCriteria: "id name description needsReview",
  providerRecords: "id name kind",
};
const entryKeys =
  "org orgSource embedding interaction business technical operations service note model legacyModel contributions";
const criterionKeys = "id type description owner evidence contributors";
function checkCriteria(items, path) {
  if (!Array.isArray(items)) fail(path + ": Kriterienliste erwartet.");
  for (const c of items) keys(c, criterionKeys, path);
}
function checkProfile(p, path) {
  keys(p, "rules phaseGates commonDoR commonDoD", path);
  for (const field of ["commonDoR", "commonDoD"])
    if (p[field] !== undefined) checkCriteria(p[field], path + "." + field);
  for (const [stage, r] of Object.entries(p.rules || {})) {
    keys(r, "useDoD criteria", path + ".rules." + stage);
    checkCriteria(r.criteria, path + ".rules." + stage);
  }
  for (const [stage, items] of Object.entries(p.phaseGates || {}))
    checkCriteria(items, path + ".phaseGates." + stage);
}
/** Supported later app versions must retain this known, lossless schema. */
export function validate(bundle) {
  safe(bundle);
  keys(bundle, rootKeys, "Export");
  if (bundle.format !== "utg-le-complete" || ![4, 5].includes(bundle.version))
    fail(
      "Vollständiger Export im Format utg-le-complete / Version 4 oder 5 erforderlich.",
    );
  const m = /^(\d+)\.(\d+)(?:\.(\d+))?$/.exec(bundle.appVersion || "");
  if (!m || Number(m[1]) < 3 || (Number(m[1]) === 3 && Number(m[2]) < 16))
    fail("Nur v3.16 RC3 oder spätere kompatible Versionen werden unterstützt.");
  if (
    Number(m[1]) === 3 &&
    Number(m[2]) === 16 &&
    !Number(m[3] || 0) &&
    !/^(RC(?:[3-9]|[1-9]\d+)|Release Candidate [3-9]|Final|Stable|GA)$/i.test(
      bundle.releaseStage || "",
    )
  )
    fail("v3.16 benötigt eine eindeutige Kennzeichnung ab RC3.");
  keys(bundle.v2, "teams selected", "v2");
  keys(bundle.v3, v3Keys, "v3");
  app.UTGStorage.validateBundle(bundle);
  if (
    bundle.v3.flowSchema !== "seven-states-v1" ||
    bundle.v3.flowCriteria?.version !== 1
  )
    fail(
      "Nur das aktuelle Team-Flow-Schema seven-states-v1 mit Kriterienversion 1 ist verlustfrei unterstützt.",
    );
  for (const t of bundle.v2.teams) {
    keys(
      t,
      "id name description assignments productIds mission goals",
      "Team " + t.id,
    );
    if (
      !Array.isArray(t.productIds) ||
      !object(t.assignments) ||
      Object.keys(t.assignments).length
    )
      fail(
        "Team " +
          t.id +
          ": nur aktuelle Produktzuordnungen und leere Legacy-Assignments unterstützt.",
      );
    if (t.id.includes("::")) fail("Team-ID enthält reservierten Trenner.");
  }
  for (const field of catalogs)
    for (const item of bundle.v3[field] || [])
      keys(item, itemKeys[field], field + "." + item.id);
  for (const [key, c] of Object.entries(bundle.v3.configs)) {
    keys(c, "status entries", "Matrix " + key);
    for (const e of Object.values(c.entries)) {
      keys(e, entryKeys, "Matrix " + key);
      for (const contribution of e.contributions || [])
        keys(
          contribution,
          "id unitType unitId description embedding interaction service",
          "Leistungsbeitrag",
        );
    }
  }
  for (const [id, c] of Object.entries(bundle.v3.teamContracts || {}))
    keys(
      c,
      "business technical operations release escalation",
      "Verantwortung " + id,
    );
  for (const list of Object.values(bundle.v3.teamDesignCriteria || {}))
    for (const c of list)
      keys(
        c,
        "id name description assessmentStatus fulfilled note needsReview assessedAt",
        "Team-Design-Kriterium",
      );
  for (const ratings of Object.values(bundle.v3.teamDesignAssessments || {}))
    for (const r of Object.values(ratings))
      keys(r, "status note assessedAt", "Design-Beurteilung");
  for (const c of Object.values(bundle.v3.agreementConfirmations || {}))
    keys(c, "status signature categorySignature confirmedAt", "Bestätigung");
  if (bundle.v3.flowGovernance)
    keys(
      bundle.v3.flowGovernance,
      "version status workItem pull wip blocked aging exceptions measurementStart measurementEnd sle qualityMinimum decisionRole evidence",
      "Flow-Governance",
    );
  for (const p of bundle.v3.policies || [])
    keys(
      p,
      "name exit owner contributors evidence wip scope type interface standardRevision",
      "Flow-Policy",
    );
  if (own(bundle.v3, "legacyArchive"))
    keys(
      bundle.v3.legacyArchive,
      "retiredServiceFields",
      "Historisches Archiv",
    );
  if (own(bundle.v3, "migrations"))
    keys(
      bundle.v3.migrations,
      "activityCatalog3110 embeddingKinds3141 policyCompletionType3140",
      "Migrationen",
    );
  if (own(bundle.v3.legacyArchive, "retiredServiceFields")) {
    const archive = bundle.v3.legacyArchive.retiredServiceFields;
    if (!object(archive)) fail("Historisches Service-Archiv: Objekt erwartet.");
    for (const record of Object.values(archive))
      keys(record, "capacity criteria", "Archivierter LE-Service");
  }
  if (
    Object.values(bundle.v3.migrations || {}).some(
      (v) => typeof v !== "boolean",
    )
  )
    fail("Ungültige Migrationskennzeichnung.");
  const f = bundle.v3.flowCriteria;
  keys(
    f,
    "version rules phaseGates commonDoR commonDoD teams profiles standardRevision",
    "Flow-Kriterien",
  );
  checkProfile(
    Object.fromEntries(
      ["rules", "phaseGates", "commonDoR", "commonDoD"]
        .filter((k) => own(f, k))
        .map((k) => [k, f[k]]),
    ),
    "ART-Flow",
  );
  for (const [id, p] of Object.entries(f.profiles || {}))
    checkProfile(p, "Team-Flow " + id);
  for (const stages of Object.values(f.teams || {}))
    for (const items of Object.values(stages))
      checkCriteria(items, "Team-Kriterien");
  checkReferences(bundle);
  return true;
}
function checkReferences(b) {
  const d = b.v3,
    teamIds = new Set(b.v2.teams.map((t) => t.id)),
    serviceIds = new Set(d.services.map((s) => s.id)),
    activityNames = new Set(d.activities.map((a) => a.name));
  const checkTeam = (id) => {
    if (!teamIds.has(id)) fail("Verweis auf unbekanntes Team: " + id);
  };
  for (const field of teamFields)
    for (const id of Object.keys(d[field] || {})) checkTeam(id);
  for (const field of ["profiles", "teams"])
    for (const id of Object.keys(d.flowCriteria?.[field] || {})) checkTeam(id);
  for (const [key, c] of Object.entries(d.configs)) {
    if (!key.endsWith("::flow"))
      fail("Legacy- oder unbekannter Matrixschlüssel: " + key);
    checkTeam(key.slice(0, -6));
    for (const [name, e] of Object.entries(c.entries)) {
      if (!activityNames.has(name))
        fail("Matrix verweist auf unbekannte Tätigkeit: " + name);
      if (e.service && !serviceIds.has(e.service))
        fail("Matrix verweist auf unbekannten LE-Service: " + e.service);
    }
  }
  for (const service of d.services)
    if (d.services.some((s) => s.id !== service.id && s.name === service.id))
      fail("Mehrdeutige LE-Service-Kennung: " + service.id);
  for (const a of d.activities)
    if (a.service && !serviceIds.has(a.service))
      fail("Tätigkeit verweist auf unbekannten LE-Service: " + a.name);
  const designIds = new Set((d.designCriteria || []).map((c) => c.id));
  for (const r of Object.values(d.teamDesignAssessments || {}))
    for (const id of Object.keys(r))
      if (!designIds.has(id))
        fail("Beurteilung verweist auf unbekanntes Design-Kriterium: " + id);
}
