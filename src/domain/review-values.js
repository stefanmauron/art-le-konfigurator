/** Existing RC6 review policies; placeholders such as "?" intentionally remain unchanged. */
const missingReview = /^(Noch zu klären|Noch zu vereinbaren|Nicht definiert)$/i;
const missingAssignment =
  /^(Noch zu klären|Noch zu vereinbaren|Nicht definiert|Nicht zugewiesen)$/i;
export const hasReviewValue = (value) =>
  !!String(value ?? "").trim() && !missingReview.test(String(value).trim());
export const hasAssignmentValue = (value) =>
  !!String(value ?? "").trim() && !missingAssignment.test(String(value).trim());
export const hasQualityValue = (value) =>
  !!String(value || "").trim() && !missingReview.test(String(value).trim());
export const hasOperatingValue = (value) =>
  typeof value === "string" &&
  !!value.trim() &&
  !missingAssignment.test(value.trim());
