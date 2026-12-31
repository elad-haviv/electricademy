import type { Track } from "@electricademy/content";

/** Letters and digits only, so that מה"ט, מה״ט and מהט are the same word, and so are אל-פסק and אל פסק. */
const plain = (text: string) =>
  text
    .toLowerCase()
    .replace(/[\u05be\-–/]/g, " ")
    .replace(/["'`׳״“”’\u0591-\u05c7]/g, "");

type Searched = Pick<Track, "title" | "description" | "audience"> & { modules: { title: string; lessons: { title: string }[] }[] };

/**
 * Does a track answer a search? Every word must be found together: in what the track says about itself, or in the
 * name of one unit or one lesson. `where` is that name, for the card to say why it is there. Null when nothing fits.
 */
export function searchTrack(track: Searched, query: string): { where?: string } | null {
  const words = plain(query).split(/\s+/).filter(Boolean);
  const has = (text: string) => words.every((w) => plain(text).includes(w));
  if (has(`${track.title} ${track.audience} ${track.description}`)) return {};
  const unit = track.modules.find((m) => has(m.title)) ?? track.modules.flatMap((m) => m.lessons).find((l) => has(l.title));
  return unit ? { where: unit.title } : null;
}
