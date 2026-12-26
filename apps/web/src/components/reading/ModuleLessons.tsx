import Link from "next/link";
import { AsideLinks, asideLinkClass } from "./ReadingPage";

export interface ModuleLesson {
  slug: string;
  title: string;
  href: string;
  /** Written, and open to this reader. */
  ready: boolean;
  done: boolean;
}

/** How many lessons the side column shows; a module can have thirty. */
const SHOWN = 7;

/** The lessons around the one being read. */
export function ModuleLessons({ title, trackHref, lessons, current }: { title: string; trackHref: string; lessons: ModuleLesson[]; current: string }) {
  const here = lessons.findIndex((l) => l.slug === current);
  const start = Math.max(0, Math.min(here - Math.floor(SHOWN / 2), lessons.length - SHOWN));
  return (
    <div>
      <AsideLinks title={title}>
        {lessons.slice(start, start + SHOWN).map((l) => (
          <li key={l.slug}>
            {l.slug === current ? (
              <span aria-current="page" className="block py-2.5 font-bold text-brand-800 dark:text-brand-200">
                {l.title}
              </span>
            ) : l.ready ? (
              <Link href={l.href} className={asideLinkClass}>
                {l.title}
                {l.done && (
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">
                    {" "}
                    <span aria-hidden>✓</span>
                    <span className="sr-only">(הושלם)</span>
                  </span>
                )}
              </Link>
            ) : (
              <span className="block py-2.5 text-slate-500 dark:text-slate-400">{l.title} · בקרוב</span>
            )}
          </li>
        ))}
      </AsideLinks>
      <p className="mt-2 text-sm">
        <Link href={trackHref} className="inline-block py-1 font-semibold text-brand-700 dark:text-brand-300">
          שיעור {here + 1} מתוך {lessons.length}, לכל המסלול ←
        </Link>
      </p>
    </div>
  );
}
