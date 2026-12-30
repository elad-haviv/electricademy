/**
 * Hebrew text with numbers, units and formulas in it, given as one string (a quiz choice, a line of
 * someone's solution). Each technical run, such as "37 / (1.732 · 0.4) = 66.8 A" or "25 mm²", is kept
 * left to right as one unit; without that the bidirectional algorithm reorders its parts.
 *
 * A run starts at a Latin letter, a digit (with its sign, as in "±10%" and "-23 / 150") or a symbol, may continue through spaces and operators, and
 * ends at a letter, a digit or a unit sign. A comma ends a run unless it groups thousands ("11,059"), so "0.94, cos φ = 0.85" stays two
 * values in their Hebrew order, and so does a full stop that ends a sentence.
 */
const RUN = /(?:(?<![^\s(:\u200e])[±+−-](?=\d))?[A-Za-z0-9ΔφηγΣΩµ√](?:(?:[A-Za-z0-9ΔφηγΣΩµ√'·×=/()+≤≥≈²³°′″% -]|\.(?=\d)|,(?=\d{3}(?!\d))|:(?=\d)|–(?=\d))*[A-Za-z0-9²³%°′″)φΩ])?/g;

export function splitMixed(text: string): { text: string; ltr: boolean }[] {
  const out: { text: string; ltr: boolean }[] = [];
  let last = 0;
  RUN.lastIndex = 0;
  for (let m = RUN.exec(text); m; m = RUN.exec(text)) {
    const cut = balancedEnd(m[0]);
    // "(1.2 + 3) / 2" is one calculation, and its first bracket belongs to it
    const whole = /^\) *[·×=/+≤≥≈-]/.test(m[0].slice(cut).trimStart()) && text[m.index - 1] === "(";
    const start = whole ? m.index - 1 : m.index;
    const run = whole ? `(${m[0]}` : m[0].slice(0, cut);
    if (start > last) out.push({ text: text.slice(last, start), ltr: false });
    out.push({ text: run, ltr: true });
    last = start + run.length;
    RUN.lastIndex = last;
  }
  if (last < text.length) out.push({ text: text.slice(last), ltr: false });
  return out;
}

/** Where a run meets a bracket that the Hebrew around it opened, as in "מתח (V)": the bracket stays with its pair. */
function balancedEnd(run: string): number {
  let open = 0;
  for (let i = 0; i < run.length; i++) {
    if (run[i] === "(") open++;
    else if (run[i] === ")" && --open < 0) return run.slice(0, i).trimEnd().length;
  }
  return run.length;
}
