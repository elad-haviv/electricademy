import Link from "next/link";
import type { ReactNode } from "react";
import { HiddenBadge } from "@/components/HiddenBadge";
import { SimFrame } from "@/components/SimFrame";
import { getCurrentAccess, getSessionUser } from "@/lib/session";
import { canUseSimulator, getSimulator, isOwnSimulator, simulatorOrigin } from "@/lib/simulators";

/**
 * A simulator from the registry, inside a lesson: `<LessonSim slug="agl-ccr">what to do in it</LessonSim>`.
 * It follows the same rules as the simulator's own page: hidden while it is not public, closed without its plan.
 */
export async function LessonSim({ slug, children }: { slug: string; children: ReactNode }) {
  const [sim, access, user] = await Promise.all([getSimulator(slug), getCurrentAccess(), getSessionUser()]);
  const origin = sim ? simulatorOrigin(sim) : null;
  const own = sim ? isOwnSimulator(sim) : false;
  return (
    <section aria-label={sim ? `סימולטור: ${sim.name}` : "סימולטור"} className="lesson-widget my-8 lg:-mx-6 min-[90rem]:-mx-8">
      <div className="mb-3 rounded-2xl bg-brand-50/60 p-5 ring-1 ring-slate-200 dark:bg-brand-950/30 dark:ring-slate-800">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-brand-700 dark:text-brand-300">
          מתרגלים בסימולטור
          {sim && <HiddenBadge item={sim} />}
        </div>
        {sim && <h3 className="!mt-1 !mb-2 !text-lg font-bold">{sim.name}</h3>}
        <div className="[&>:first-child]:!mt-0 [&>:last-child]:!mb-0">{children}</div>
      </div>
      {!sim ? (
        <p className="text-sm text-slate-600 dark:text-slate-400">הסימולטור הזה עוד לא פתוח.</p>
      ) : !canUseSimulator(sim, access) || !sim.embeddable || !(own || origin) ? (
        <Link href={`/simulators/${sim.slug}`} className="font-semibold text-brand-700 underline dark:text-brand-300">
          לעמוד של הסימולטור
        </Link>
      ) : (
        <SimFrame slug={sim.slug} name={sim.name} url={sim.url} origin={own ? null : origin} loggedIn={Boolean(user)} inLesson />
      )}
    </section>
  );
}
