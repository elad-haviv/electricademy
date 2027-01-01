import "server-only";
import type { Track } from "@electricademy/content";
import { isPublic } from "@electricademy/content/visibility";
import { PRICE_TAG } from "./edits/keys";
import { tagsOf } from "./edits/catalog";
import type { SimulatorRow } from "./simulators";
import { EQUIPMENT, type EquipmentKey } from "./world/plant";

/** A place along the line that leads on into the site. */
export interface StopLink {
  href: string;
  title: string;
  note: string;
  tag?: "חינם" | "Pro";
  /** Not public yet: only the site's managers get it, and it is marked for them. */
  hidden?: boolean;
}

type Target = { track: string } | { sim: string; note: string } | { eq: EquipmentKey } | { href: string; title: string; note: string };

/** The stops of the home page's journey, from the power station to the socket. Each key is a camera stop (lib/world/world.js). */
export const JOURNEY = [
  { key: "hero", volts: 400_000, name: "תחנת הכוח", to: [] },
  { key: "sub", volts: 161_000, name: "תחנת משנה", to: [{ track: "academic" }, { track: "professionals" }] },
  { key: "pole", volts: 22_000, name: "רשת החלוקה", to: [{ track: "technician" }, { sim: "agl-edu", note: "סימולטור: איתור קצרים ונתקים במעגל מסלול" }] },
  { key: "station", volts: 22_000, name: "תחנת טרנספורמציה", to: [{ eq: "mv" }, { eq: "dry" }, { sim: "hv-edu", note: "סימולטור: סדר פעולות ונעילות" }] },
  { key: "lv", volts: 400, name: "לוח מתח נמוך", to: [] },
  {
    key: "backup",
    volts: 400,
    name: "גיבוי",
    to: [{ href: "/facility?run=1", title: "להפיל את הרשת", note: "תרחיש מלא, שלב אחר שלב" }, { eq: "sync" }, { sim: "genset-edu", note: "סימולטור: גנרטור דיזל בתלת־ממד" }],
  },
  { key: "loads", volts: 400, name: "צרכנים", to: [{ eq: "servers" }, { eq: "chill" }, { eq: "pumps" }] },
  {
    key: "scada",
    volts: 400,
    name: "חדר הבקרה",
    to: [{ href: "/facility?look=scada", title: "לפתוח את מסך ה־SCADA", note: "אותו תרשים, חי" }, { sim: "ladder", note: "סימולטור: תכנות בקרים בדיאגרמת סולם" }],
  },
  { key: "flat", volts: 230, name: "הדירה", to: [{ track: "basics" }, { track: "bagrut" }, { track: "licensing" }] },
] as const satisfies readonly { key: string; volts: number; name: string; to: readonly Target[] }[];

const EQ_NOTE: Partial<Record<EquipmentKey, string>> = {
  mv: "תאים, מפסקים וחיווי מתח",
  dry: "ליפופים יצוקים, 22/0.4 קילו־וולט",
  sync: "מתי מותר לסגור את המפסק",
  servers: "מעברים קרים ומעברים חמים",
  chill: "מקררים מים לכל הבניין",
  pumps: "ארבע משאבות במקביל",
};

/** The links of each stop, without what the person behind this request may not see: pass the visible tracks and simulators. */
export async function journeyLinks(tracks: readonly Track[], sims: readonly SimulatorRow[]): Promise<StopLink[][]> {
  const tag = async (kind: "track" | "sim", id: string, tier: string) =>
    (await tagsOf(kind, id)).includes(PRICE_TAG) ? ({ tag: tier === "free" ? "חינם" : "Pro" } as const) : {};
  const resolve = async (to: Target): Promise<StopLink | null> => {
    if ("href" in to) return to;
    if ("eq" in to) {
      const e = EQUIPMENT.find((x) => x.key === to.eq)!;
      return { href: `/facility?look=${e.key}`, title: `${e.name} מקרוב`, note: EQ_NOTE[e.key] ?? "" };
    }
    if ("track" in to) {
      const t = tracks.find((x) => x.slug === to.track);
      return t ? { href: `/tracks/${t.slug}`, title: t.title, note: "מסלול לימוד", hidden: !isPublic(t), ...(await tag("track", t.slug, t.tier)) } : null;
    }
    const s = sims.find((x) => x.slug === to.sim);
    return s ? { href: `/simulators/${s.slug}`, title: s.name, note: to.note, hidden: !isPublic(s), ...(await tag("sim", s.slug, s.tier)) } : null;
  };
  return Promise.all(JOURNEY.map(async (stop) => (await Promise.all(stop.to.map(resolve))).filter((l) => l !== null)));
}
