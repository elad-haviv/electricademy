/** "72 שיעורים · 3 מוכנים": while a track is being written, its full length alone would promise too much. */
export function lessonCountText(total: number, ready: number): string {
  const all = total === 1 ? "שיעור אחד" : `${total} שיעורים`;
  if (ready >= total) return all;
  if (ready === 0) return `${all} · בקרוב`;
  return `${all} · ${ready === 1 ? "אחד מוכן" : `${ready} מוכנים`}`;
}
