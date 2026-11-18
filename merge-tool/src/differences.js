import { stable } from "./shared.js";
export function differences(a, b, path = "") {
  if (stable(a) === stable(b)) return [];
  if (
    a &&
    b &&
    typeof a === "object" &&
    typeof b === "object" &&
    !Array.isArray(a) &&
    !Array.isArray(b)
  )
    return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) =>
      differences(a[k], b[k], path ? path + "." + k : k),
    );
  return [{ path: path || "Wert", a, b }];
}
