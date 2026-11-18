/** Merge orchestration. Inputs are cloned; file operations remain outside this module. */
import { validate } from "./schema.js";
import {
  clone,
  stable,
  equal,
  own,
  fail,
  catalogs,
  teamFields,
} from "./shared.js";
import {
  teamUnit,
  freshId,
  renameTeam,
  renameCatalog,
  renameName,
  affected,
} from "./references.js";
import { mergedMetadata } from "./metadata.js";
import { analyzeLosses } from "./losses.js";
export { validate } from "./schema.js";
export { stable } from "./shared.js";
/** Choices use conflict keys shown by analyze. A complete team is one conflict unit. */
export function analyze(a, b, choices = {}, options = {}) {
  validate(a);
  validate(b);
  const A = clone(a),
    B = clone(b),
    conflicts = [],
    warnings = [],
    changes = [],
    renames = [];
  const key = (kind, id) => kind + ":" + id;
  // Apply deliberate "both" decisions first, then compare dependent objects.
  for (const field of ["teams", ...catalogs]) {
    const aa = field === "teams" ? A.v2.teams : A.v3[field] || [],
      bb = field === "teams" ? B.v2.teams : B.v3[field] || [],
      used = new Set([...aa, ...bb].map((x) => x.id));
    for (const item of [...bb]) {
      const other = aa.find((x) => x.id === item.id),
        k = key(field, item.id),
        choice = choices[k];
      if (other && choice?.take === "both") {
        if (
          equal(
            field === "teams" ? teamUnit(A, other) : other,
            field === "teams" ? teamUnit(B, item) : item,
          )
        )
          continue;
        // Opaque historical organisation maps may embed identities. Never guess.
        if (Object.keys(B.organisations || {}).length)
          fail(
            "«Beide behalten» ist bei nicht leeren historischen Organisationsdaten nicht sicher möglich. A oder B wählen.",
          );
        const old = item.id,
          next = freshId(old, used);
        field === "teams"
          ? renameTeam(B, old, next)
          : renameCatalog(B, field, old, next);
        renames.push({ kind: field, from: old, to: next });
        const requested = choice.name?.trim();
        if (requested) renameName(B, field, next, requested);
        changes.push({
          kind: field,
          id: next,
          action: "Beide behalten",
          source: "B",
          originalId: old,
        });
        conflicts.push({
          key: k,
          kind: field,
          label: other.name,
          options: ["A", "B", "both"],
          resolved: true,
          choice: clone(choice),
          a: clone(field === "teams" ? teamUnit(A, other) : other),
          b: clone(field === "teams" ? teamUnit(B, item) : item),
          affectedA: affected(A, field, other),
          affectedB: affected(B, field, item),
        });
      }
    }
  }
  // Resolve equal-name / different-ID situations explicitly. RC3 disallows duplicate names.
  for (const field of ["teams", ...catalogs]) {
    const aa = field === "teams" ? A.v2.teams : A.v3[field] || [],
      bb = field === "teams" ? B.v2.teams : B.v3[field] || [];
    const seen = new Map(
      aa
        .filter((x) => choices[key(field, x.id)]?.take !== "B")
        .map((x) => [x.name.trim().toLocaleLowerCase("de-CH"), x]),
    );
    for (const item of bb) {
      if (
        aa.some((x) => x.id === item.id) &&
        choices[key(field, item.id)]?.take === "A"
      )
        continue;
      const same = seen.get(item.name.trim().toLocaleLowerCase("de-CH"));
      if (same && same.id !== item.id) {
        const k = "name:" + field + ":" + item.id,
          c = choices[k];
        let resolved = false;
        if (c?.name?.trim()) {
          const name = c.name.trim();
          if (
            ![...aa, ...bb.filter((x) => x !== item)].some(
              (x) =>
                x.name.trim().toLocaleLowerCase("de-CH") ===
                name.toLocaleLowerCase("de-CH"),
            )
          ) {
            renameName(B, field, item.id, name);
            resolved = true;
            changes.push({
              kind: field,
              id: item.id,
              action: "Umbenannt",
              before: same.name,
              after: name,
              source: "B",
            });
          }
        }
        conflicts.push({
          key: k,
          kind: "name",
          label: field + " · " + same.name,
          options: ["rename"],
          resolved,
          choice: clone(c),
          a: clone(same),
          b: clone(item),
          affectedB: affected(B, field, item),
        });
      }
      seen.set(item.name.trim().toLocaleLowerCase("de-CH"), item);
    }
  }
  const resolve = (k, kind, label, x, y, allowBoth = false, details = {}) => {
    if (x === undefined) {
      changes.push({ kind, id: k, label, action: "Hinzugefügt", source: "B" });
      return clone(y);
    }
    if (y === undefined) {
      changes.push({ kind, id: k, label, action: "Erhalten", source: "A" });
      return clone(x);
    }
    if (equal(x, y)) {
      changes.push({ kind, id: k, label, action: "Identisch", source: "A+B" });
      return clone(x);
    }
    const c = choices[k],
      resolved = ["A", "B"].includes(c?.take);
    conflicts.push({
      key: k,
      kind,
      label,
      options: allowBoth ? ["A", "B", "both"] : ["A", "B"],
      resolved,
      choice: clone(c),
      a: clone(x),
      b: clone(y),
      ...details,
    });
    if (resolved)
      changes.push({
        kind,
        id: k,
        label,
        action: "Konflikt entschieden",
        source: c.take,
      });
    return clone(c?.take === "B" ? y : x);
  };
  const out = clone(A);
  const metadata = mergedMetadata(a, b, options.mergedAt);
  Object.assign(out, metadata.values);
  for (const field of catalogs) {
    if (!own(A.v3, field) && !own(B.v3, field)) continue;
    const aa = A.v3[field] || [],
      bb = B.v3[field] || [];
    out.v3[field] = [...new Set([...aa, ...bb].map((x) => x.id))].map((id) => {
      const x = aa.find((x) => x.id === id),
        y = bb.find((x) => x.id === id);
      return resolve(key(field, id), field, (x || y).name, x, y, true, {
        affectedA: x ? affected(A, field, x) : [],
        affectedB: y ? affected(B, field, y) : [],
      });
    });
  }
  // Matrix entries are keyed by activity name, but identity is the catalog ID.
  // Re-key each source in one pass so swaps never overwrite another entry.
  const referenceErrors = [];
  for (const [source, bundle] of [
    ["A", A],
    ["B", B],
  ]) {
    const mapping = new Map(
      bundle.v3.activities.flatMap((activity) => {
        const target = out.v3.activities.find((x) => x.id === activity.id);
        const pending = conflicts.some(
          (c) => c.key === key("activities", activity.id) && !c.resolved,
        );
        return target && !pending && target.name !== activity.name
          ? [[activity.name, target.name]]
          : [];
      }),
    );
    for (const [configKey, config] of Object.entries(bundle.v3.configs)) {
      const entries = Object.entries(config.entries).map(([name, value]) => [
        mapping.get(name) || name,
        value,
      ]);
      if (new Set(entries.map(([name]) => name)).size !== entries.length) {
        referenceErrors.push(
          "Tätigkeitszuordnung in " +
            source +
            " / " +
            configKey +
            " würde Einträge überschreiben. Tätigkeitsentscheidungen prüfen.",
        );
        continue;
      }
      config.entries = Object.fromEntries(entries);
    }
    for (const [from, to] of mapping)
      changes.push({
        kind: "activityReference",
        source,
        action: "Tätigkeitsverweis angepasst",
        before: from,
        after: to,
      });
  }
  out.v2.teams = [];
  out.v3.configs = {};
  for (const f of teamFields) if (own(A.v3, f) || own(B.v3, f)) out.v3[f] = {};
  out.v3.flowCriteria = clone(A.v3.flowCriteria);
  out.v3.flowCriteria.profiles = {};
  out.v3.flowCriteria.teams = {};
  for (const id of new Set([...A.v2.teams, ...B.v2.teams].map((t) => t.id))) {
    const at = A.v2.teams.find((t) => t.id === id),
      bt = B.v2.teams.find((t) => t.id === id),
      u = resolve(
        key("teams", id),
        "teams",
        (at || bt).name,
        at ? teamUnit(A, at) : undefined,
        bt ? teamUnit(B, bt) : undefined,
        true,
      );
    out.v2.teams.push(u.team);
    if (own(u, "configs")) out.v3.configs[id + "::flow"] = u.configs;
    for (const f of teamFields) if (own(u, f)) out.v3[f][id] = u[f];
    for (const f of ["profiles", "teams"])
      if (own(u, "flow:" + f)) out.v3.flowCriteria[f][id] = u["flow:" + f];
  }
  // A product may have exactly one responsible team. Offer an explicit repair.
  for (const product of [...out.v3.products]) {
    const owners = out.v2.teams.filter((t) =>
      t.productIds.includes(product.id),
    );
    if (owners.length < 2) continue;
    const k = "ownership:" + product.id,
      c = choices[k],
      resolved =
        c?.take === "duplicate" || owners.some((t) => t.id === c?.take);
    conflicts.push({
      key: k,
      kind: "ownership",
      label: "Produktverantwortung · " + product.name,
      options: owners.map((t) => t.id).concat("duplicate"),
      owners: owners.map((t) => ({ id: t.id, name: t.name })),
      resolved,
      choice: clone(c),
      a: { product, teams: owners.map((t) => t.name) },
      b: {
        rule: "Genau ein verantwortliches Team pro Produkt. Bei Produktkopien erhält jede weitere Kopie eine neue ID und den Teamnamen als Namenszusatz.",
      },
    });
    if (!resolved) continue;
    const used = new Set(out.v3.products.map((p) => p.id));
    for (const [i, t] of owners.entries()) {
      if (c.take === "duplicate" && i > 0) {
        const next = clone(product);
        next.id = freshId(product.id, used);
        next.name = product.name + " (" + t.name + ")";
        out.v3.products.push(next);
        t.productIds = t.productIds.map((id) =>
          id === product.id ? next.id : id,
        );
        renames.push({
          kind: "products",
          from: product.id,
          to: next.id,
          team: t.id,
          name: next.name,
        });
      } else if (c.take !== "duplicate" && t.id !== c.take)
        t.productIds = t.productIds.filter((id) => id !== product.id);
    }
    changes.push({
      kind: "ownership",
      id: product.id,
      action: "Konflikt entschieden",
      source: c.take,
    });
  }
  const handled = new Set([
    ...catalogs,
    ...teamFields,
    "configs",
    "flowCriteria",
    "legacyArchive",
    "team",
    "product",
    "navigationEpoch",
    "updated",
  ]);
  for (const field of new Set([...Object.keys(A.v3), ...Object.keys(B.v3)])) {
    if (handled.has(field)) continue;
    if (
      ["providers", "embeddings", "interactions", "legacyModels"].includes(
        field,
      )
    )
      out.v3[field] = [
        ...new Set([...(A.v3[field] || []), ...(B.v3[field] || [])]),
      ];
    else if (["embeddingKinds", "migrations"].includes(field)) {
      out.v3[field] = {};
      for (const k of new Set([
        ...Object.keys(A.v3[field] || {}),
        ...Object.keys(B.v3[field] || {}),
      ]))
        out.v3[field][k] = resolve(
          "global:" + field + ":" + k,
          field,
          field + " · " + k,
          A.v3[field]?.[k],
          B.v3[field]?.[k],
        );
    } else
      out.v3[field] = resolve(
        "global:" + field,
        field,
        field,
        A.v3[field],
        B.v3[field],
      );
  }
  for (const field of new Set([
    ...Object.keys(A.v3.flowCriteria),
    ...Object.keys(B.v3.flowCriteria),
  ]))
    if (!["teams", "profiles"].includes(field))
      out.v3.flowCriteria[field] = resolve(
        "flow:" + field,
        "ART-Flow",
        field,
        A.v3.flowCriteria[field],
        B.v3.flowCriteria[field],
      );
  if (A.v3.legacyArchive || B.v3.legacyArchive) {
    out.v3.legacyArchive = {};
    if (
      own(A.v3.legacyArchive, "retiredServiceFields") ||
      own(B.v3.legacyArchive, "retiredServiceFields")
    )
      out.v3.legacyArchive.retiredServiceFields = {};
    const aa = A.v3.legacyArchive?.retiredServiceFields || {},
      bb = B.v3.legacyArchive?.retiredServiceFields || {};
    for (const id of new Set([...Object.keys(aa), ...Object.keys(bb)]))
      out.v3.legacyArchive.retiredServiceFields[id] = resolve(
        "archive:" + id,
        "Historisches Service-Archiv",
        id,
        aa[id],
        bb[id],
      );
  }
  out.organisations = {};
  for (const k of new Set([
    ...Object.keys(A.organisations || {}),
    ...Object.keys(B.organisations || {}),
  ]))
    out.organisations[k] = resolve(
      "organisation:" + k,
      "Organisation",
      k,
      A.organisations?.[k],
      B.organisations?.[k],
    );
  // Explicit navigation/metadata policy: keep A; no claim of merging browser state.
  warnings.push(
    "Navigation stammt aus A. Nicht vorhandene eigenständige Objekte bleiben erhalten. Bei der Auswahl einer ganzen Teamfassung können Inhalte der anderen Fassung im Ergebnis entfallen; diese Rückgänge müssen bestätigt werden.",
  );
  if (
    !equal(a.appVersion, b.appVersion) ||
    !equal(a.releaseStage, b.releaseStage)
  )
    warnings.push(
      "Unterschiedliche App-Versionen: bekanntes Schema wird geprüft. Zielversion muss dieses Schema unterstützen.",
    );
  if (Object.keys(out.v3.agreementConfirmations || {}).length)
    warnings.push(
      "Ursprüngliche Statusbestätigungen bleiben erhalten. Geänderte gemeinsame Inhalte können im Konfigurator eine erneute fachliche Bestätigung erfordern.",
    );
  if (renames.length)
    warnings.push(
      "IDs wurden auf ausdrückliche Auswahl geändert. Bestehende Statusbestätigungen können dadurch eine erneute fachliche Bestätigung benötigen.",
    );
  const unresolved = conflicts.filter((c) => !c.resolved),
    errors = [...referenceErrors, ...metadata.errors];
  if (!unresolved.length)
    try {
      validate(out);
    } catch (e) {
      errors.push(e.message);
    }
  const losses = analyzeLosses(
    conflicts,
    { A, B },
    choices,
    options.confirmedLosses || {},
  );
  const unconfirmedLosses = losses.filter((loss) => !loss.confirmed).length;
  const structurallyReady = !unresolved.length && !errors.length;
  return {
    bundle: out,
    conflicts,
    unresolved: unresolved.length,
    errors,
    warnings,
    changes,
    renames,
    metadata: metadata.policy,
    losses,
    unconfirmedLosses,
    structurallyReady,
    ready: structurallyReady && !unconfirmedLosses,
  };
}
