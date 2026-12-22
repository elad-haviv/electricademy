/** A number with exactly `digits` decimals, for values shown beside a unit (always inside dir="ltr"). */
export function num(value: number, digits = 1): string {
  return Number.isFinite(value) ? value.toFixed(digits) : "–";
}

/** Trims trailing zeros: 5.50 → "5.5", 90 → "90". For numbers the learner typed. */
export function plain(value: number): string {
  return Number.isFinite(value) ? String(Number(value.toFixed(4))) : "–";
}
