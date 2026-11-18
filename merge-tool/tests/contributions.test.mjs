import { consentFor } from "./helpers.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { analyze, validate } from "../src/merge.js";
const fixture = JSON.parse(
  fs.readFileSync(new URL("fixtures/Laptop-1.json", import.meta.url)),
);
function make() {
  const b = structuredClone(fixture);
  b.version = 5;
  b.releaseStage = "RC6";
  const t = b.v2.teams[0],
    p = b.v3.providerRecords[0];
  b.v3.configs[t.id + "::flow"].entries[b.v3.activities[0].name].contributions =
    [
      {
        id: "contribution-test",
        unitType: "provider",
        unitId: p.id,
        description: "Teil A",
        embedding: b.v3.embeddings[0],
        interaction: b.v3.interactions[0],
        service: "",
      },
      {
        id: "contribution-team",
        unitType: "team",
        unitId: b.v2.teams[1].id,
        description: "Teil B",
        embedding: b.v3.embeddings[0],
        interaction: b.v3.interactions[0],
        service: b.v3.services[0].id,
      },
    ];
  return b;
}
const entry = (b) =>
  b.v3.configs[b.v2.teams[0].id + "::flow"].entries[b.v3.activities[0].name];
test("Version 5 with typed contributions validates and identical merge is lossless", () => {
  const a = make();
  validate(a);
  const r = analyze(a, a);
  assert(r.ready);
  assert.deepEqual(entry(r.bundle).contributions, entry(a).contributions);
});
test("Mixing version 4 and 5 produces version 5 for RC6", () => {
  const a = make();
  const b = structuredClone(a);
  delete entry(b).contributions;
  b.version = 4;
  b.releaseStage = "RC4";
  let r = analyze(b, a);
  const choices = Object.fromEntries(
    r.conflicts.map((c) => [c.key, { take: "B" }]),
  );
  r = analyze(b, a, choices);
  assert(r.structurallyReady);
  r = analyze(b, a, choices, { confirmedLosses: consentFor(r) });
  assert(r.ready);
  assert.equal(r.bundle.version, 5);
  assert.equal(r.bundle.releaseStage, "RC6");
  assert.deepEqual(entry(r.bundle).contributions, entry(a).contributions);
});
test("Conflicting contribution descriptions require explicit selection", () => {
  const a = make(),
    b = make();
  entry(b).contributions[0].description = "Andere Arbeitsteilung";
  const r = analyze(a, b);
  assert(!r.ready);
  assert(r.unresolved > 0);
});
test("Missing typed team/provider/service references and duplicate units are rejected", () => {
  for (const mutate of [
    (b) => (entry(b).contributions[0].unitId = "missing"),
    (b) => (entry(b).contributions[1].unitId = "missing"),
    (b) => (entry(b).contributions[1].service = "missing"),
    (b) => (entry(b).contributions[0].description = ""),
    (b) =>
      entry(b).contributions.push({
        ...entry(b).contributions[0],
        id: "other",
      }),
  ]) {
    const b = make();
    mutate(b);
    assert.throws(() => validate(b));
  }
});
test("Both service and provider catalog identities remap contribution references", () => {
  const a = make(),
    b = make();
  const pid = b.v3.providerRecords[0].id,
    sid = b.v3.services[0].id;
  b.v3.providerRecords[0].name += " B";
  b.v3.providers = b.v3.providers.map((n) =>
    n === a.v3.providerRecords[0].name ? b.v3.providerRecords[0].name : n,
  );
  for (const s of b.v3.services)
    if (s.provider === a.v3.providerRecords[0].name)
      s.provider = b.v3.providerRecords[0].name;
  for (const c of Object.values(b.v3.configs))
    for (const e of Object.values(c.entries))
      if (e.org === a.v3.providerRecords[0].name)
        e.org = b.v3.providerRecords[0].name;
  b.v3.services[0].name += " B";
  const choices = {
    ["providerRecords:" + pid]: { take: "both", name: "Zusatzanbieter" },
    ["services:" + sid]: { take: "both", name: "Zusatzservice" },
  };
  let r = analyze(a, b, choices);
  for (let i = 0; i < 5 && !r.ready; i++) {
    for (const c of r.conflicts)
      if (!c.resolved)
        choices[c.key] = { take: c.options.includes("B") ? "B" : c.options[0] };
    r = analyze(a, b, choices);
    if (r.structurallyReady && r.unconfirmedLosses)
      r = analyze(a, b, choices, { confirmedLosses: consentFor(r) });
  }
  assert(r.ready, JSON.stringify(r.errors));
  const c = entry(r.bundle).contributions;
  assert.equal(
    c[0].unitId,
    r.renames.find((x) => x.kind === "providerRecords").to,
  );
  assert.equal(c[1].service, r.renames.find((x) => x.kind === "services").to);
});
test("Keeping both teams remaps typed references in other team flows", () => {
  const a = make(),
    b = make(),
    id = b.v2.teams[1].id;
  b.v2.teams[1].name += " Variante B";
  const choices = { ["teams:" + id]: { take: "both", name: "Zusatzteam" } };
  let r = analyze(a, b, choices);
  for (let i = 0; i < 6 && !r.ready; i++) {
    for (const c of r.conflicts)
      if (!c.resolved)
        choices[c.key] = {
          take: c.options.includes("B")
            ? "B"
            : c.options.includes("duplicate")
              ? "duplicate"
              : c.options[0],
        };
    r = analyze(a, b, choices);
    if (r.structurallyReady && r.unconfirmedLosses)
      r = analyze(a, b, choices, { confirmedLosses: consentFor(r) });
  }
  assert(r.ready, JSON.stringify(r.errors));
  assert.equal(
    entry(r.bundle).contributions[1].unitId,
    r.renames.find((x) => x.kind === "teams").to,
  );
});
