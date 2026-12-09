import { equal, stable, own } from "./shared.js";
// Existing explicit open states; a different non-empty wording is a change, not an inferred loss.
const open =
  /^(Noch zu klären|Noch zu vereinbaren|Nicht definiert|Nicht zugewiesen)$/i;
const technical = new Set([
  "id",
  "assessedAt",
  "confirmedAt",
  "signature",
  "categorySignature",
]);
const executionFields = [
  "org",
  "orgSource",
  "embedding",
  "interaction",
  "service",
];
const labels = {
  "flow:profiles": "Team-Flow-Kriterien",
  "flow:teams": "Team-Phasenkriterien",
  team: "Team und Produktzuordnungen",
  productIds: "Produktzuordnungen",
  business: "Fachliche Verantwortung",
  technical: "Technische Verantwortung",
  operations: "Betriebliche Verantwortung",
  release: "Releaseentscheid",
  escalation: "Eskalation",
  description: "Beschreibung",
  mission: "Teammission",
  goals: "Teamziele",
  owner: "Verantwortliche Rolle",
  evidence: "Nachweis",
  contributors: "Mitwirkende",
  note: "Notiz",
  embedding: "Einbindung",
  interaction: "Zusammenarbeit",
  service: "LE-Service",
  org: "Ausführung",
  commonDoR: "DoR-Kriterien",
  commonDoD: "DoD-Kriterien",
  teamContracts: "Verantwortungen",
  teamDesignCriteria: "Team-Design-Kriterien",
  teamDesignAssessments: "Design-Beurteilungen",
  agreementConfirmations: "Bestätigungen",
};
const meaningful = (value) => {
  if (value === undefined || value === null) return false;
  if (typeof value === "string")
    return !!value.trim() && !open.test(value.trim());
  if (Array.isArray(value)) return value.some(meaningful);
  if (typeof value === "object")
    return Object.entries(value).some(
      ([k, v]) => !technical.has(k) && meaningful(v),
    );
  return true;
};
const identity = (item) =>
  item && typeof item === "object" ? (item.id ?? item.name) : undefined;
function entryProjection(entry, bundle) {
  const service = (ref) =>
    bundle.v3.services.find((s) => s.id === ref || s.name === ref);
  const parts = entry.contributions || [entry];
  return Object.fromEntries(
    ["org", "embedding", "interaction", "service"].map((field) => [
      field,
      parts.map((part) => {
        const svc = service(part.service);
        if (field === "org") {
          if (part.unitType === "provider")
            return bundle.v3.providerRecords?.find((p) => p.id === part.unitId)
              ?.name;
          if (part.unitType === "team")
            return bundle.v2.teams.find((t) => t.id === part.unitId)?.name;
          return part.orgSource === "service" ? svc?.provider : part.org;
        }
        if (field === "service") return svc?.id || part.service;
        return part[field] || svc?.[field];
      }),
    ]),
  );
}
function compareValues(before, after, path, items, label = path) {
  const isTeamProfile = path === "team.mission" || path === "team.goals";
  const hasContent = isTeamProfile
    ? (value) => [value].flat().some((text) => !!text?.trim())
    : meaningful;
  if (equal(before, after) || !hasContent(before)) return;
  const add = (kind, message, value = before) =>
    items.push({
      path,
      kind,
      message,
      before: value,
      after: after === undefined ? null : after,
    });
  if (
    before &&
    after &&
    typeof before === "object" &&
    typeof after === "object" &&
    !Array.isArray(before) &&
    !Array.isArray(after)
  ) {
    for (const [key, value] of Object.entries(before))
      if (!technical.has(key))
        compareValues(
          value,
          after[key],
          path + "." + key,
          items,
          label + " · " + (labels[key] || key),
        );
    return;
  }
  if (!hasContent(after)) {
    add("cleared", label + " entfällt oder wird geleert");
    return;
  }
  if (Array.isArray(before)) {
    if (!Array.isArray(after)) {
      add("removed", label + " wird durch eine andere Struktur ersetzt");
      return;
    }
    const remaining = [...after];
    for (const [i, item] of before.entries()) {
      if (isTeamProfile && !hasContent(item)) continue;
      const id = identity(item);
      const match = remaining.findIndex((candidate) =>
        id === undefined ? equal(item, candidate) : identity(candidate) === id,
      );
      const next = remaining[match];
      // Repeated goals are separate list items; each can match only once.
      if (isTeamProfile && match >= 0) remaining.splice(match, 1);
      const itemLabel = item?.name || item?.description || id || String(item);
      if (next === undefined)
        items.push({
          path: path + "[" + (id ?? i) + "]",
          kind: "removed",
          message: label + " · " + itemLabel + " entfällt",
          before: item,
          after: null,
        });
      else
        compareValues(
          item,
          next,
          path + "[" + (id ?? i) + "]",
          items,
          label + " · " + itemLabel,
        );
    }
    return;
  }
}
function compareExecution(before, after, path, items, sources, label = "") {
  const old = entryProjection(before, sources.before),
    next = entryProjection(after, sources.after);
  for (const field of ["org", "embedding", "interaction", "service"])
    if (meaningful(old[field]) && !meaningful(next[field]))
      items.push({
        path: path + "." + field,
        kind: "cleared",
        message:
          (label ? label + " · " : "") +
          labels[field] +
          " entfällt oder wird ungeklärt",
        before: old[field],
        after: next[field],
      });
}
function compareEntry(before, after, path, items, sources) {
  if (before.contributions) {
    for (const part of before.contributions) {
      const match =
        after.contributions?.find((p) => p.id === part.id) ||
        after.contributions?.find(
          (p) => p.unitType === part.unitType && p.unitId === part.unitId,
        );
      if (!match)
        items.push({
          path: path + ".contributions[" + part.id + "]",
          kind: "contribution",
          message: "Leistungsbeitrag entfällt: " + part.description,
          before: part,
          after: null,
        });
      else {
        const partPath = path + ".contributions[" + part.id + "]";
        compareExecution(
          { contributions: [part] },
          { contributions: [match] },
          partPath,
          items,
          sources,
          "Leistungsbeitrag",
        );
        for (const [field, value] of Object.entries(part))
          if (
            !technical.has(field) &&
            !executionFields.includes(field) &&
            !["unitType", "unitId"].includes(field)
          )
            compareValues(
              value,
              match[field],
              partPath + "." + field,
              items,
              labels[field] || field,
            );
      }
    }
  } else {
    let selected = after;
    if (after.contributions) {
      const previousOrg = entryProjection(before, sources.before).org[0];
      const matching = after.contributions.filter(
        (part) =>
          entryProjection({ contributions: [part] }, sources.after).org[0] ===
          previousOrg,
      );
      if (matching.length) selected = { ...after, contributions: matching };
    }
    compareExecution(before, selected, path, items, sources);
  }
  for (const [field, value] of Object.entries(before))
    if (
      !executionFields.includes(field) &&
      field !== "contributions" &&
      !technical.has(field)
    )
      compareValues(
        value,
        after[field],
        path + "." + field,
        items,
        labels[field] || field,
      );
}
function compareTeam(before, after, sources) {
  const items = [],
    old = before.configs,
    next = after.configs;
  if (old && !next)
    items.push({
      path: "configs",
      kind: "matrix",
      count: Object.keys(old.entries || {}).length,
      message:
        "Leistungsmatrix mit " +
        Object.keys(old.entries || {}).length +
        " Tätigkeitszuordnungen entfällt",
      before: old,
      after: null,
    });
  else if (old && next) {
    compareValues(
      old.status,
      next.status,
      "configs.status",
      items,
      "Vereinbarungsstatus",
    );
    for (const [name, entry] of Object.entries(old.entries || {})) {
      if (!own(next.entries, name))
        items.push({
          path: "configs.entries." + name,
          kind: "activity",
          message: "Tätigkeitszuordnung entfällt: " + name,
          before: entry,
          after: null,
        });
      else {
        const firstItem = items.length;
        compareEntry(
          entry,
          next.entries[name],
          "configs.entries." + name,
          items,
          sources,
        );
        for (const item of items.slice(firstItem))
          item.message = name + " · " + item.message;
      }
    }
  }
  for (const [field, value] of Object.entries(before))
    if (field !== "configs")
      compareValues(value, after[field], field, items, labels[field] || field);
  return items;
}
/** Compare only explicitly discarded versus selected units. Keeping both is not a loss. */
export function analyzeLosses(conflicts, sources, choices, confirmedLosses) {
  const losses = [];
  for (const conflict of conflicts) {
    if (
      conflict.kind === "ownership" &&
      conflict.resolved &&
      conflict.choice?.take !== "duplicate"
    ) {
      const selected = conflict.owners.find(
        (owner) => owner.id === conflict.choice.take,
      );
      const items = conflict.owners
        .filter((owner) => owner.id !== selected.id)
        .map((owner) => ({
          path: "teams." + owner.id + ".productIds",
          kind: "productAssignment",
          message: "Produktzuordnung entfällt bei " + owner.name,
          before: { team: owner.id, product: conflict.a.product.id },
          after: null,
        }));
      const signature = stable({
        key: conflict.key,
        selected: conflict.choice.take,
        choices,
        items,
      });
      const confirmation = confirmedLosses[conflict.key],
        confirmed =
          (typeof confirmation === "string"
            ? confirmation
            : confirmation?.signature) === signature;
      losses.push({
        key: conflict.key,
        label: conflict.label,
        description:
          "Das Produkt wird " +
          selected.name +
          " zugeordnet. Die aufgeführten weiteren Teamzuordnungen entfallen im Ergebnis.",
        selectedSource: selected.name,
        discardedSource: "weitere Teamzuordnungen",
        items,
        signature,
        confirmed,
        confirmedAt: confirmed ? confirmation?.confirmedAt || null : null,
      });
      continue;
    }

    if (
      !conflict.resolved ||
      !["A", "B"].includes(conflict.choice?.take) ||
      conflict.a === undefined ||
      conflict.b === undefined
    )
      continue;
    const selected = conflict.choice.take,
      discarded = selected === "A" ? "B" : "A";
    const before = discarded === "A" ? conflict.a : conflict.b,
      after = selected === "A" ? conflict.a : conflict.b;
    const items =
      conflict.kind === "teams"
        ? compareTeam(before, after, {
            before: sources[discarded],
            after: sources[selected],
          })
        : [];
    if (conflict.kind !== "teams")
      compareValues(before, after, conflict.key, items, conflict.label);
    if (!items.length) continue;
    // Bound to the exact content effects and all decisions. UI also resets on every input replacement.
    const signature = stable({ key: conflict.key, selected, choices, items });
    const confirmation = confirmedLosses[conflict.key],
      confirmed =
        (typeof confirmation === "string"
          ? confirmation
          : confirmation?.signature) === signature;
    losses.push({
      key: conflict.key,
      label: conflict.label,
      selectedSource: selected,
      discardedSource: discarded,
      items,
      signature,
      confirmed,
      confirmedAt: confirmed ? confirmation?.confirmedAt || null : null,
    });
  }
  return losses;
}
