import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { inlineField } from "@/components/manage/EditText";
import { ManageRows } from "@/components/manage/ManageRows";
import { LiveRail } from "@/components/world/LiveRail";
import { editKey } from "@/lib/edits/keys";
import { readEdit } from "@/lib/edits/store";

export interface OutlineLesson {
  slug: string;
  title: string;
  href: string;
  /** Written, and open to this reader. */
  ready: boolean;
  done: boolean;
  /** Its own flag of publicity. */
  public: boolean;
}

export interface OutlineModule {
  slug: string;
  title: string;
  lessons: OutlineLesson[];
}

/**
 * The whole track beside a lesson, on the same line with stops as the track's own page: the module of this lesson is
 * open, and the sections of the lesson stand under its name. `manage`: "<track>/<module>", for the owner's tools.
 */
export async function LessonOutline({ track, modules, module: open, current, sections, manage }: { track: { href: string; title: string }; modules: OutlineModule[]; module: string; current: string; sections?: ReactNode; manage?: string | null }) {
  const all = modules.flatMap((m) => m.lessons);
  const written = all.filter((l) => l.ready).length;
  const done = all.filter((l) => l.ready && l.done).length;
  const record = (l: OutlineLesson) => {
    const here = l.slug === current;
    return (
      <div data-node={here ? "here" : l.ready && l.done ? "" : l.ready ? "ready" : "off"} data-small="" className="leading-snug">
        {here ? (
          <span aria-current="page" className="block py-2.5 font-bold text-spark-300">
            {l.title}
          </span>
        ) : l.ready ? (
          <Link href={l.href} className="block py-2.5 text-slate-100 hover:text-spark-300 hover:underline">
            {l.title}
            {l.done && <span className="sr-only"> (הושלם)</span>}
          </Link>
        ) : (
          <span className="block py-2.5 text-slate-400">{l.title} · בקרוב</span>
        )}
      </div>
    );
  };
  return (
    <nav aria-label="תוכן המסלול">
      <Link href={track.href} className="block text-lg leading-tight font-extrabold hover:text-spark-300">
        {track.title}
      </Link>
      <p className="mt-1 mb-4 text-sm text-slate-300">{done > 0 ? `סיימתם ${done} מתוך ${written} שיעורים מוכנים` : written === 1 ? "שיעור אחד מוכן" : `${written} שיעורים מוכנים`}</p>
      <LiveRail calm>
        {await Promise.all(
          modules.map(async (m) => (
            <details key={m.slug} open={m.slug === open} className="group/module border-t border-slate-800">
              <summary data-node={m.lessons.some((l) => l.ready && l.done) ? "" : m.lessons.some((l) => l.ready) ? "ready" : "off"} className="flex min-h-12 cursor-pointer list-none items-center gap-2 py-2.5 leading-snug font-bold hover:text-spark-300 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1">{m.title}</span>
                <ChevronDown className="size-4 shrink-0 transition group-open/module:rotate-180" aria-hidden />
              </summary>
              {m.slug === open && manage ? (
                <ManageRows
                  className="pb-3 text-[15px]"
                  of={{ type: "lessons", module: manage, slugs: m.lessons.map((l) => l.slug), offset: 0, revision: (await readEdit(editKey("module", manage, "order")))?.revision ?? 0 }}
                  rows={await Promise.all(
                    m.lessons.map(async (l) => ({
                      key: l.slug,
                      name: l.title,
                      content: record(l),
                      edit: await inlineField("lesson", `${manage}/${l.slug}`, "title", l.title),
                      lesson: l.public ? `${manage}/${l.slug}` : null,
                    })),
                  )}
                />
              ) : (
                <ul className="pb-3 text-[15px]">
                  {m.lessons.map((l) => (
                    <li key={l.slug}>
                      {record(l)}
                      {l.slug === current && sections && <div className="pb-2">{sections}</div>}
                    </li>
                  ))}
                </ul>
              )}
            </details>
          )),
        )}
      </LiveRail>
    </nav>
  );
}
