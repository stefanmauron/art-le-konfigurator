/** Explicitly tested application releases. A future label alone is not a compatibility proof. */
const releaseRank = (bundle) => {
  if (!/^3\.16(?:\.0)?$/.test(bundle.appVersion || "")) return null;
  const stage = /^(?:RC|Release Candidate\s*)(\d+)$/i.exec(
    bundle.releaseStage || "",
  );
  const rank = Number(stage?.[1]);
  return rank >= 3 && rank <= 8 ? rank : null;
};
export function mergedMetadata(a, b, mergedAt = new Date().toISOString()) {
  const version = Math.max(a.version, b.version),
    containsTeamProfiles = [a, b].some((source) =>
      source.v2.teams.some(
        (team) => team.mission !== undefined || team.goals !== undefined,
      ),
    ),
    minimum = containsTeamProfiles ? 8 : version === 5 ? 6 : 3;
  const candidates = [a, b]
    .map(releaseRank)
    .filter((rank) => rank !== null && rank >= minimum);
  const errors = [];
  const rank = candidates.length ? Math.max(...candidates) : null;
  if (rank === null)
    errors.push(
      "Keine für dieses Exportformat geprüfte Zielversion unter den Quellen. Geprüft sind v3.16 RC3–RC8; Format 5 benötigt mindestens RC6 und Teamprofile benötigen RC8.",
    );
  const date = new Date(mergedAt);
  if (!Number.isFinite(date.getTime()))
    throw Error("Ungültiger Zeitpunkt der Zusammenführung.");
  return {
    values: {
      version,
      ...(rank === null
        ? {}
        : { appVersion: "3.16", releaseStage: "RC" + rank }),
      exported: date.toISOString(),
    },
    errors,
    policy: {
      selection: "Höchste geprüfte App-Version der Quellen",
      testedReleases: "v3.16 RC3–RC8",
      exported: "Zeitpunkt der Zusammenführung",
      navigation: "Datei A",
      sources: [a, b].map((x) => ({
        appVersion: x.appVersion,
        releaseStage: x.releaseStage,
        exported: x.exported,
      })),
      target:
        rank === null
          ? null
          : { appVersion: "3.16", releaseStage: "RC" + rank, version },
    },
  };
}
