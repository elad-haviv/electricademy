/** The parts of a quote that the owner highlighted: "3-10 15-20", by character, the end not included. */
export type Range = [from: number, to: number];

export function readRanges(value: unknown, length: number): Range[] {
  const ranges = String(value ?? "")
    .split(" ")
    .map((r) => /^(\d+)-(\d+)$/.exec(r))
    .flatMap((m): Range[] => (m ? [[Number(m[1]), Math.min(length, Number(m[2]))]] : []));
  return join(ranges);
}
export const writeRanges = (ranges: readonly Range[]) => join(ranges).map((r) => r.join("-")).join(" ");

function join(ranges: readonly Range[]): Range[] {
  const out: Range[] = [];
  for (const [a, b] of [...ranges].sort((x, y) => x[0] - y[0])) {
    if (b <= a) continue;
    const last = out.at(-1);
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

/** Marks a part, or takes the mark off when all of it is marked already. */
export function toggleRange(ranges: readonly Range[], [a, b]: Range): Range[] {
  if (!ranges.some(([x, y]) => x <= a && b <= y)) return join([...ranges, [a, b]]);
  return join(ranges.flatMap(([x, y]): Range[] => (y <= a || x >= b ? [[x, y]] : [[x, a], [b, y]])));
}

/** What is left of the marks when only a part of the quote stays. */
export const cutRanges = (ranges: readonly Range[], [a, b]: Range): Range[] => join(ranges.map(([x, y]): Range => [Math.max(x, a) - a, Math.min(y, b) - a]));

export interface Word {
  text: string;
  at: number;
  /** With the space after it. */
  end: number;
}
/** The words of each paragraph of a quote, with their place in the whole of it. */
export function quoteWords(quote: string): Word[][] {
  let at = 0;
  return quote.split("\n").map((line) => {
    const start = at;
    at += line.length + 1;
    return [...line.matchAll(/\S+\s*/g)].map((m) => ({ text: m[0], at: start + m.index, end: start + m.index + m[0].trimEnd().length }));
  });
}
