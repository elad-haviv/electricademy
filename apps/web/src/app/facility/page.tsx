import type { Metadata } from "next";
import { Night } from "@/components/Night";
import { SiteText } from "@/components/manage/EditText";
import { Facility } from "@/components/world/Facility";
import { siteText } from "@/lib/edits/catalog";
import { listSimulators } from "@/lib/simulators";
import { isEquipment, type EquipmentKey } from "@/lib/world/plant";

// What is not public yet, and the texts that the owner changed, depend on who is asking.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return { title: await siteText("facility.title"), description: await siteText("facility.intro") };
}

/** The simulator that goes on from a piece of equipment. */
const SIMULATOR: Partial<Record<EquipmentKey, string>> = { mv: "hv-edu", gens: "genset-edu", sync: "genset-edu" };

export default async function FacilityPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ look, run }, sims] = await Promise.all([searchParams, listSimulators().catch(() => [])]);
  const links = Object.fromEntries(
    Object.entries(SIMULATOR).flatMap(([key, slug]) => {
      const sim = sims.find((s) => s.slug === slug);
      return sim ? [[key, { href: `/simulators/${slug}`, name: sim.name }]] : [];
    }),
  );
  return (
    <div>
      <Night />
      <h1 className="text-4xl font-black tracking-tight lg:text-5xl">
        <SiteText k="facility.title" />
      </h1>
      <p className="mt-2 mb-6 max-w-3xl text-lg text-slate-600 dark:text-slate-400">
        <SiteText k="facility.intro" />
      </p>
      <Facility start={isEquipment(look) ? look : "site"} run={run === "1"} simulators={links} />
      <p className="mt-6 max-w-3xl text-sm text-slate-600 dark:text-slate-400">
        הזוהר ממחיש את זרימת האנרגיה. הוא לא קשת חשמלית, ובמציאות לא רואים אותו. המודלים להמחשה, לא בקנה מידה מדויק, והזמנים אופייניים ומשתנים ממתקן למתקן.
      </p>
    </div>
  );
}
