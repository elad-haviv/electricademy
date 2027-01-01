import Link from "next/link";
import type { Metadata } from "next";
import { Badge, buttonClass, Card } from "@electricademy/ui";
import { Night } from "@/components/Night";
import { Tags } from "@/components/manage/Tags";
import { isPublic } from "@electricademy/content/visibility";
import { HiddenBadge } from "@/components/HiddenBadge";
import { EditText, SiteText } from "@/components/manage/EditText";
import { ItemTools } from "@/components/manage/ItemTools";
import { siteBanner } from "@/lib/edits/catalog";
import { SimulatorViewer } from "@/components/world/SimulatorViewer";
import { SIMULATOR_SHOTS } from "@/lib/simulatorShots";
import { PageBanner } from "@/components/PageBanner";
import { LEVEL_LABELS } from "@/lib/labels";
import { getCurrentAccess } from "@/lib/session";
import { canUseSimulator, listSimulators, type SimulatorRow } from "@/lib/simulators";

// Reads the database / session on every request.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "סימולטורים" };

/** Simulators on one subject get a heading of their own once there are a few of them. */
const GROUP = { topic: "airfield-lighting", title: "תאורת שדות תעופה", min: 3 };

export default async function SimulatorsPage() {
  const [rows, access] = await Promise.all([
    listSimulators(),
    getCurrentAccess(),
  ]);
  const inGroup = rows.filter((s) => s.topics.includes(GROUP.topic));
  const grouped = inGroup.length >= GROUP.min ? inGroup : [];
  const rest = rows.filter((s) => !grouped.includes(s));
  const viewer = SIMULATOR_SHOTS.flatMap((shots) => {
    const sim = rows.find((s) => s.slug === shots.slug);
    return sim ? [{ slug: sim.slug, name: sim.name, public: isPublic(sim), stop: shots.stop, text: shots.subtitle, shot: shots.shots[0] }] : [];
  });
  const card = (s: SimulatorRow, Heading: "h2" | "h3") => {
    const unlocked = canUseSimulator(s, access);
    return (
      <Card key={s.slug} className="flex flex-col">
        <div className="flex flex-wrap items-center gap-2">
          <Heading className="text-lg font-bold"><EditText kind="sim" id={s.slug} field="title">{s.name}</EditText></Heading>
          <Tags kind="sim" id={s.slug} title={s.name} tier={s.tier === "pro" ? "pro" : "free"} ownTier />
          <Badge>{LEVEL_LABELS[s.level] ?? s.level}</Badge>
          <HiddenBadge item={s} />
          <ItemTools kind="sim" id={s.slug} title={s.name} />
        </div>
        <p className="mt-2 flex-1 text-sm text-slate-600 dark:text-slate-400"><EditText kind="sim" id={s.slug} field="description">{s.description}</EditText></p>
        <div className="mt-4">
          {unlocked ? (
            <div className="flex flex-wrap items-center gap-3">
              <Link href={`/simulators/${s.slug}`} className={buttonClass("primary")}>
                כניסה לסימולטור
              </Link>
              <a href={s.url} target="_blank" rel="noopener" className="text-sm text-slate-500 hover:underline dark:text-slate-400">
                בלשונית חדשה ↗
              </a>
            </div>
          ) : (
            <Link href={`/simulators/${s.slug}`} className={buttonClass("secondary")}>
              🔒 זמין ב־Pro
            </Link>
          )}
        </div>
      </Card>
    );
  };
  return (
    <>
      <Night />
      <PageBanner title={<SiteText k="simulators.title" />} subtitle={<SiteText k="simulators.intro" />} {...(await siteBanner("simulators"))} />
      <SimulatorViewer items={viewer} />
      <div className="grid gap-4 md:grid-cols-2">
        {rest.map((s) => card(s, "h2"))}
      </div>
      {grouped.length > 0 && (
        <section aria-labelledby="sim-group" className="mt-10 space-y-4">
          <h2 id="sim-group" className="text-2xl font-extrabold">
            {GROUP.title}
          </h2>
          <div className="grid gap-4 md:grid-cols-2">{grouped.map((s) => card(s, "h3"))}</div>
        </section>
      )}
      {rows.length === 0 && <p className="text-slate-500 dark:text-slate-400">עדיין אין סימולטורים. יש להריץ את סקריפט ה־seed.</p>}
    </>
  );
}
