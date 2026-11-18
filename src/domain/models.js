import { contributions, unitLabel, hasContributions } from "./contributions.js";
/** Domain catalog identities, service resolution and legacy normalization. */
export function createModels(app, migrations) {
  const embeddings = [
    "Im Team integriert",
    "Anderes Team im selben ART",
    "Shared Services",
    "Leistungserbringer ausserhalb des ART",
  ];
  const interactions = [
    "Gemeinsame Erarbeitung",
    "Servicebezug",
    "Befähigung",
    "Beratung / punktuelle Unterstützung",
  ];
  const embeddingDefaults = {
    "Im Team integriert": "embedded",
    "Anderes Team im selben ART": "art-team",
    "Shared Services": "shared",
    "Leistungserbringer ausserhalb des ART": "outside",
  };
  function embeddingKind(data, name) {
    return (
      data?.embeddingKinds?.[name] ||
      embeddingDefaults[name] ||
      (name === "Eigenes Team im ART" ? "art-team" : "custom")
    );
  }
  function normalizeEmbeddings(data) {
    data.embeddingKinds ??= {};
    data.migrations ??= {};
    const old = "Eigenes Team im ART",
      next = "Anderes Team im selben ART";
    if (
      !data.migrations.embeddingKinds3141 &&
      (!Object.hasOwn(data.embeddingKinds, old) ||
        data.embeddingKinds[old] === "art-team") &&
      (!Object.hasOwn(data.embeddingKinds, next) ||
        data.embeddingKinds[next] === "art-team")
    ) {
      if (Array.isArray(data.embeddings))
        data.embeddings = [
          ...new Set(
            data.embeddings.map((name) => (name === old ? next : name)),
          ),
        ];
      for (const item of [
        ...(data.services || []),
        ...Object.values(data.configs || {}).flatMap((c) =>
          Object.values(c.entries || {}),
        ),
      ])
        if (item.embedding === old) item.embedding = next;
      if (Object.hasOwn(data.embeddingKinds, old)) {
        data.embeddingKinds[next] = data.embeddingKinds[old];
        delete data.embeddingKinds[old];
      }
    }
    data.migrations.embeddingKinds3141 = true;
    for (const name of data.embeddings || [])
      if (!Object.hasOwn(data.embeddingKinds, name))
        data.embeddingKinds[name] = embeddingDefaults[name] || "custom";
    return data;
  }
  function renameEmbedding(data, oldName, newName) {
    normalizeEmbeddings(data);
    if (oldName === newName) return;
    if ((data.embeddings || []).includes(newName))
      throw Error("Dieser Name ist bereits vorhanden.");
    const kind = embeddingKind(data, oldName);
    if (Array.isArray(data.embeddings))
      data.embeddings = data.embeddings.map((name) =>
        name === oldName ? newName : name,
      );
    for (const item of [
      ...(data.services || []),
      ...Object.values(data.configs || {}).flatMap((c) =>
        Object.values(c.entries || {}),
      ),
    ])
      if (item.embedding === oldName) item.embedding = newName;
    data.embeddingKinds[newName] = kind;
    delete data.embeddingKinds[oldName];
  }

  const providerLegacyKind = (name) =>
    name === "ART" || name === "UTG-ART"
      ? "art"
      : name === "ISCeco"
        ? "isceco"
        : name.includes("ART +")
          ? "joint"
          : name.includes("Shared")
            ? "shared"
            : "other";
  function providerKind(data, name) {
    return (
      data?.providerRecords?.find((r) => r.name === name)?.kind ||
      providerLegacyKind(String(name || ""))
    );
  }
  function normalizeProviders(data) {
    data.providerRecords ??= [];
    const names = new Set(
      [
        ...(data.providers || []),
        ...(data.services || []).map((s) => s.provider),
        ...Object.values(data.configs || {}).flatMap((c) =>
          Object.values(c.entries || {}).map((e) => e.org),
        ),
      ].filter(
        (v) => v && !["Noch zu klären", "Nicht erforderlich"].includes(v),
      ),
    );
    for (const name of names)
      if (!data.providerRecords.some((r) => r.name === name)) {
        let id = "provider-" + encodeURIComponent(name),
          suffix = 1;
        while (data.providerRecords.some((r) => r.id === id))
          id = "provider-" + encodeURIComponent(name) + "-" + suffix++;
        data.providerRecords.push({
          id,
          name,
          kind: providerLegacyKind(name),
        });
      }
    return data;
  }
  function validateCatalogName(data, type, name, previous) {
    const normalized = name.trim().toLocaleLowerCase("de-CH");
    if (!normalized) throw Error("Bitte einen Namen eingeben.");
    if (
      ["noch zu klären", "nicht erforderlich", "__proto__"].includes(normalized)
    )
      throw Error(
        "Dieser Name ist für einen Systemzustand reserviert. Bitte einen anderen Namen verwenden.",
      );
    if (
      (data[type] || []).some(
        (value) =>
          value !== previous &&
          value.trim().toLocaleLowerCase("de-CH") === normalized,
      )
    )
      throw Error("Dieser Name ist bereits vorhanden.");
    if (
      type === "providers" &&
      previous !== undefined &&
      data.providerRecords?.some(
        (r) =>
          r.name !== previous &&
          r.name.trim().toLocaleLowerCase("de-CH") === normalized,
      )
    )
      throw Error("Dieser Name ist bereits als Anbieterkennung vorhanden.");
    return true;
  }
  function renameProvider(data, oldName, newName) {
    normalizeProviders(data);
    const record = data.providerRecords.find((r) => r.name === oldName);
    if (record) record.name = newName;
    return data;
  }
  const embeddingCategories = [
    ["embedded", "Im betrachteten Team"],
    ["art-team", "Anderes Team im selben ART"],
    ["shared", "Geteilte Spezialkompetenz / Shared Services"],
    ["outside", "Ausserhalb des ART"],
    ["custom", "Eigene Kategorie (keine automatische Shared-Service-Zählung)"],
  ];
  function resolveService(data, reference) {
    if (!reference) return null;
    const matches = (data.services || []).filter(
      (s) => s.id === reference || s.name === reference,
    );
    return matches.length === 1 ? matches[0] : null;
  }
  function normalizeServiceReferences(data) {
    normalizeEmbeddings(data);
    for (const activity of data.activities || []) {
      const service = resolveService(data, activity.service);
      if (service) activity.service = service.id;
    }
    for (const config of Object.values(data.configs || {}))
      for (const entry of Object.values(config.entries || {})) {
        const service = resolveService(data, entry.service);
        if (service) entry.service = service.id;
        if (entry.orgSource === undefined) entry.orgSource = "explicit";
      }
    return data;
  }
  function effective(data, entry) {
    if (entry.contributions) {
      const parts = entry.contributions;
      const dimension = (field) =>
        parts.some((c) => !c[field] || c[field] === "Noch zu klären")
          ? "Noch zu klären"
          : [...new Set(parts.map((c) => c[field]))].join(" · ");
      return {
        ...entry,
        org: parts
          .map((c) =>
            c.unitType === "team" ? "Konfiguriertes Team" : unitLabel(data, c),
          )
          .join(" + "),
        embedding: dimension("embedding"),
        interaction: dimension("interaction"),
        service: parts.length === 1 ? parts[0].service : "",
      };
    }
    const service = resolveService(data, entry.service);
    return {
      ...entry,
      org:
        entry.orgSource === "service"
          ? service?.provider || "Noch zu klären"
          : entry.org || "Noch zu klären",
      embedding: entry.embedding || service?.embedding || "Noch zu klären",
      interaction:
        entry.interaction || service?.interaction || "Noch zu klären",
    };
  }
  function serviceOptions(data, current) {
    const options = [
      { value: "", label: "Kein LE-Service" },
      ...(data.services || []).map((s) => ({ value: s.id, label: s.name })),
    ];
    if (current && !resolveService(data, current)) {
      const existing = options.find((o) => o.value === current);
      if (existing) existing.label = "Ungeklärter Bezug: " + current;
      else
        options.push({
          value: current,
          label: "Ungeklärter Bezug: " + current,
        });
    }
    return options;
  }
  function policyCriterion(data, stage) {
    return (
      data?.policies?.find((p) => p.name === stage)?.exit ||
      "Kriterium noch offen"
    );
  }
  return {
    contributions,
    unitLabel,
    hasContributions,
    providerKind,
    normalizeProviders,
    renameProvider,
    validateCatalogName,
    embeddingCategories,
    embeddings,
    interactions,
    embeddingKind,
    normalizeEmbeddings,
    renameEmbedding,
    migrate: migrations.migrate,
    migrateItem: migrations.migrateItem,
    effective,
    policyCriterion,
    resolveService,
    normalizeServiceReferences,
    serviceOptions,
  };
}
