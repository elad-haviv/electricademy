import "server-only";
import type { Interpretation, InterpretationRef } from "@electricademy/content";
import { getLawDoc } from "./law";

/** "תקנות החשמל (התקנת לוחות במתח עד 1000 וולט), התשנ"א-1991" → "התקנת לוחות במתח עד 1000 וולט". */
export function shortLawTitle(slug: string): string {
  const full = getLawDoc(slug)?.title ?? slug;
  return full.replace(/^תקנות החשמל\s*\((.+)\)\s*,.*$/, "$1").replace(/,\s*[^,]*\d{4}\s*$/, "");
}

/** "לוחות · תקנה 27" style label for a reference. */
export function refLabel(ref: InterpretationRef): string {
  const name = shortLawTitle(ref.slug);
  const unit = ref.slug === "electricity-law" ? "סעיף" : "תקנה";
  return ref.section ? `${name}, ${unit} ${ref.section}` : name;
}

/** 2018-09-05 → 5.9.2018 */
export function hebrewDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d}.${m}.${y}`;
}

export function regulationLabels(i: Interpretation): string[] {
  return i.regulations.map(refLabel);
}
