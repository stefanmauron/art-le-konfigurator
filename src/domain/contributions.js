/** Typed execution contributions. Legacy entries remain lossless until explicitly edited. */
export function contributions(data, entry, teams = []) {
  if (Array.isArray(entry.contributions)) return entry.contributions;
  const service = (data.services || []).find(
    (s) => s.id === entry.service || s.name === entry.service,
  );
  const name = entry.orgSource === "service" ? service?.provider : entry.org;
  if (!name || ["Noch zu klären", "Nicht erforderlich"].includes(name))
    return [];
  const provider = data.providerRecords?.find((p) => p.name === name);
  return [
    {
      id: "legacy",
      unitType: provider ? "provider" : "legacy",
      unitId: provider?.id || name,
      description: "",
      embedding: entry.embedding || service?.embedding || "Noch zu klären",
      interaction:
        entry.interaction || service?.interaction || "Noch zu klären",
      service: service?.id || "",
      legacy: true,
    },
  ];
}
export function unitLabel(data, contribution, teams = []) {
  if (contribution.unitType === "team")
    return (
      teams.find((t) => t.id === contribution.unitId)?.name ||
      "Unbekanntes Team: " + contribution.unitId
    );
  if (contribution.unitType === "provider")
    return (
      data.providerRecords?.find((p) => p.id === contribution.unitId)?.name ||
      "Unbekannter Leistungserbringer: " + contribution.unitId
    );
  return contribution.unitId;
}
export function validateContributions(bundle) {
  const data = bundle.v3,
    teams = bundle.v2.teams;
  for (const config of Object.values(data.configs || {}))
    for (const entry of Object.values(config.entries || {})) {
      if (entry.contributions === undefined) continue;
      if (!Array.isArray(entry.contributions) || !entry.contributions.length)
        throw Error("Mindestens ein Leistungsbeitrag ist erforderlich.");
      const units = new Set(),
        ids = new Set();
      for (const c of entry.contributions) {
        if (
          !c ||
          typeof c !== "object" ||
          Array.isArray(c) ||
          Object.keys(c).some(
            (k) =>
              ![
                "id",
                "unitType",
                "unitId",
                "description",
                "embedding",
                "interaction",
                "service",
              ].includes(k),
          )
        )
          throw Error("Ungültiger Leistungsbeitrag.");
        for (const key of [
          "id",
          "unitId",
          "description",
          "embedding",
          "interaction",
          "service",
        ])
          if (typeof c[key] !== "string")
            throw Error("Ungültiges Beitragsfeld: " + key);
        if (!c.id.trim() || ids.has(c.id))
          throw Error("Fehlende oder doppelte Beitrags-ID.");
        ids.add(c.id);
        if (!c.description.trim())
          throw Error(
            "Bitte die Arbeitsteilung für jeden Beitrag beschreiben.",
          );
        if (
          c.unitType === "provider" &&
          data.providerRecords?.find((p) => p.id === c.unitId)?.kind === "joint"
        )
          throw Error(
            "Bisherige Sammelwerte bitte manuell in einzelne Beiträge aufteilen.",
          );
        const unitsList =
          c.unitType === "team"
            ? teams
            : c.unitType === "provider"
              ? data.providerRecords
              : null;
        if (!unitsList?.some((u) => u.id === c.unitId))
          throw Error("Unbekannte ausführende Einheit im Leistungsbeitrag.");
        const key = c.unitType + ":" + c.unitId;
        if (units.has(key))
          throw Error(
            "Eine ausführende Einheit darf je Tätigkeit nur einmal vorkommen.",
          );
        units.add(key);
        if (
          ![
            ...(data.embeddings || []),
            "Noch zu klären",
            "Nicht erforderlich",
          ].includes(c.embedding) ||
          ![
            ...(data.interactions || []),
            "Noch zu klären",
            "Nicht erforderlich",
          ].includes(c.interaction)
        )
          throw Error(
            "Unbekannte Einbindung oder Zusammenarbeit im Leistungsbeitrag.",
          );
        if (c.service && !data.services?.some((s) => s.id === c.service))
          throw Error("Unbekannter LE-Service im Leistungsbeitrag.");
      }
    }
  return true;
}
export function hasContributions(data, type, id) {
  return Object.values(data.configs || {}).some((c) =>
    Object.values(c.entries || {}).some((e) =>
      e.contributions?.some((x) => x.unitType === type && x.unitId === id),
    ),
  );
}
