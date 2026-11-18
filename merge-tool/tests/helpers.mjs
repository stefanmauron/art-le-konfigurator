import { analyze } from "../src/merge.js";
export const consentFor = (result) =>
  Object.fromEntries(
    result.losses.map((loss) => [
      loss.key,
      { signature: loss.signature, confirmedAt: "2026-11-18T10:00:00.000Z" },
    ]),
  );
/** Positive invariant tests explicitly consent to reported reductions; gate tests call analyze directly. */
export function analyzeWithConsent(a, b, choices = {}, options = {}) {
  const result = analyze(a, b, choices, options);
  return result.structurallyReady && result.unconfirmedLosses
    ? analyze(a, b, choices, {
        ...options,
        confirmedLosses: consentFor(result),
      })
    : result;
}
