/**
 * Hebrew text with numbers, units and formulas in it, given as one string (a quiz choice, a line of
 * someone's solution). Each technical run, such as "37 / (1.732 · 0.4) = 66.8 A" or "25 mm²", is kept
 * left to right as one unit; without that the bidirectional algorithm reorders its parts.
 *
 * A run starts at a Latin letter, a digit or a symbol, may continue through spaces and operators, and
 * ends at a letter, a digit or a unit sign. A comma ends a run unless it groups thousands ("11,059"), so "0.94, cos φ = 0.85" stays two
 * values in their Hebrew order, and so does a full stop that ends a sentence.
 */
const RUN = /[A-Za-z0-9ΔφηγΣΩµ√](?:(?:[A-Za-z0-9ΔφηγΣΩµ√'·×=/()+≤≥≈²³°′″% -]|\.(?=\d)|,(?=\d{3}(?!\d))|:(?=\d)|–(?=\d))*[A-Za-z0-9²³%°′″)φΩ])?/g;

export function splitMixed(text: string): { text: string; ltr: boolean }[] {
  const out: { text: string; ltr: boolean }[] = [];
  let last = 0;
  for (const m of text.matchAll(RUN)) {
    const start = m.index;
    if (start > last) out.push({ text: text.slice(last, start), ltr: false });
    out.push({ text: m[0], ltr: true });
    last = start + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), ltr: false });
  return out;
}
