import release from "../release.json" with { type: "json" };
export const toolRelease = release;
/** One report model for on-screen readiness and the downloaded evidence. */
export function mergeReport(
  files,
  result,
  choices,
  created = new Date().toISOString(),
) {
  return {
    toolVersion: release.version,
    created,
    ready: result.ready,
    structurallyReady: result.structurallyReady,
    inputs: files.map((f) => ({
      name: f.name,
      sha256: f.sha256,
      appVersion: f.bundle.appVersion,
      releaseStage: f.bundle.releaseStage,
      version: f.bundle.version,
      exported: f.bundle.exported,
    })),
    output: {
      appVersion: result.bundle.appVersion,
      releaseStage: result.bundle.releaseStage,
      version: result.bundle.version,
      exported: result.bundle.exported,
    },
    decisions: structuredClone(choices),
    changes: result.changes,
    renames: result.renames,
    warnings: result.warnings,
    errors: result.errors,
    unresolved: result.unresolved,
    unconfirmedLosses: result.unconfirmedLosses,
    losses: result.losses.map(({ signature, ...loss }) =>
      structuredClone(loss),
    ),
    metadataPolicy: result.metadata,
    confirmationPolicy:
      "Entfallene Inhalte und geleerte Angaben müssen ausdrücklich bestätigt werden. Dies bestätigt die Auswahl, keine fachliche Freigabe des Teamstands.",
  };
}
