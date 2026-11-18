/** Common value operations; no application state. */
export const clone = (value) =>
  value === undefined ? undefined : structuredClone(value);
export const stable = (value) => JSON.stringify(sort(value));
function sort(v) {
  if (Array.isArray(v)) return v.map(sort);
  return v && typeof v === "object"
    ? Object.fromEntries(
        Object.keys(v)
          .sort()
          .map((k) => [k, sort(v[k])]),
      )
    : v;
}
export const equal = (a, b) => stable(a) === stable(b);
export const object = (v) =>
  v !== null && typeof v === "object" && !Array.isArray(v);
export const own = (o, k) => Object.hasOwn(o || {}, k);
export const fail = (message) => {
  throw Error(message);
};
export const teamFields = [
  "teamContracts",
  "teamDesignCriteria",
  "teamDesignAssessments",
  "agreementConfirmations",
];
export const catalogs = [
  "products",
  "services",
  "activities",
  "designCriteria",
  "providerRecords",
];
