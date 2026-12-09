import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { analyze } from "../src/merge.js";
import { consentFor } from "./helpers.mjs";

const A = JSON.parse(
  readFileSync(new URL("fixtures/Laptop-1.json", import.meta.url), "utf8"),
);

test("RC8 team profiles are merged with their exact wording and goal order", () => {
  const a = structuredClone(A);
  const b = structuredClone(A);
  a.releaseStage = "RC7";
  b.releaseStage = "RC8";
  const team = b.v2.teams[0];
  Object.assign(team, {
    mission: "Testing über den gesamten Lösungslebenszyklus",
    goals: ["E2E-Tests", "Tests automatisieren", "Teams befähigen"],
  });
  for (const [left, right, take] of [
    [a, b, "B"],
    [b, a, "A"],
  ]) {
    const key = "teams:" + team.id;
    const pending = analyze(left, right);
    assert(!pending.ready);
    assert(pending.conflicts.some((conflict) => conflict.key === key));
    const result = analyze(left, right, { [key]: { take } });
    assert(result.ready);
    assert.equal(result.bundle.releaseStage, "RC8");
    assert.deepEqual(result.bundle.v2.teams[0], team);
  }
});

test("RC8 goal order and duplicate goals are preserved; removals require consent", () => {
  const a = structuredClone(A);
  const b = structuredClone(A);
  a.releaseStage = b.releaseStage = "RC8";
  const [left, right] = [a.v2.teams[0], b.v2.teams[0]];
  left.mission = "Testing anbieten";
  left.goals = [
    "Tests automatisieren",
    "Teams befähigen",
    "Tests automatisieren",
  ];
  right.goals = [
    "Teams befähigen",
    "Tests automatisieren",
    "Tests automatisieren",
  ];
  const key = "teams:" + left.id;
  const choices = { [key]: { take: "B" } };
  const reordered = analyze(a, b, choices);
  assert.deepEqual(
    reordered.losses[0].items.map((item) => item.path),
    ["team.mission"],
  );
  assert.deepEqual(reordered.bundle.v2.teams[0].goals, right.goals);
  right.goals.pop();
  const shortened = analyze(a, b, choices);
  assert(!shortened.ready);
  assert.deepEqual(
    shortened.losses[0].items.map((item) => item.path),
    ["team.mission", "team.goals[2]"],
  );
  assert(
    analyze(a, b, choices, { confirmedLosses: consentFor(shortened) }).ready,
  );
});

test("Invalid profiles are rejected and profile exports require an RC8 target", () => {
  const a = structuredClone(A);
  a.releaseStage = "RC8";
  const team = a.v2.teams[0];
  team.mission = 42;
  assert.throws(() => analyze(a, a), /Mission.*Text/);
  team.mission = "Testing anbieten";
  team.goals = [42];
  assert.throws(() => analyze(a, a), /Ziele/);
  team.goals = ["Teams befähigen"];
  a.releaseStage = "RC9";
  const result = analyze(A, a);
  assert(!result.ready);
  assert.equal(result.metadata.target, null);
});

test("Explicit RC8 profile text that resembles an open role is still content", () => {
  const a = structuredClone(A);
  const b = structuredClone(A);
  a.releaseStage = b.releaseStage = "RC8";
  const team = a.v2.teams[0];
  team.mission = "Noch zu klären";
  team.goals = ["Nicht definiert"];
  const choices = { ["teams:" + team.id]: { take: "B" } };
  const result = analyze(a, b, choices);
  assert(!result.ready);
  assert.deepEqual(
    result.losses[0].items.map((item) => item.path),
    ["team.mission", "team.goals"],
  );
  assert(analyze(a, b, choices, { confirmedLosses: consentFor(result) }).ready);
});
