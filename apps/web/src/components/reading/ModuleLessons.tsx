import Link from "next/link";
import { inlineField } from "@/components/manage/EditText";
import { ManageRows } from "@/components/manage/ManageRows";
import { editKey } from "@/lib/edits/keys";
import { readEdit } from "@/lib/edits/store";
import { AsideLinks, asideLinkClass, asideListClass } from "./ReadingPage";

export interface ModuleLesson {
  slug: string;
  title: string;
  href: string;
  /** Written, and open to this reader. */
  ready: boolean;
  done: boolean;
  /** Its own flag of publicity. */
  public: boolean;
}

/** How many lessons the side column shows; a module can have thirty. */
const SHOWN = 7;

/** The lessons around the one being read. */
export async function ModuleLessons({ title, trackHref, lessons, current, manage }: { title: string; trackHref: string; lessons: ModuleLesson[]; current: string; /** "<track>/<module>", when the owner's tools go with the lessons. */ manage?: string | null }) {
  const here = lessons.findIndex((l) => l.slug === current);
  const start = Math.max(0, Math.min(here - Math.floor(SHOWN / 2), lessons.length - SHOWN));
  const shown = lessons.slice(start, start + SHOWN);
  const record = (l: ModuleLesson) =>
    l.slug === current ? (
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
    );
  const list = manage && (
    <ManageRows
      className={asideListClass}
      of={{ type: "lessons", module: manage, slugs: lessons.map((l) => l.slug), offset: start, revision: (await readEdit(editKey("module", manage, "order")))?.revision ?? 0 }}
      rows={await Promise.all(
        shown.map(async (l) => ({
          key: l.slug,
          name: l.title,
          content: record(l),
          edit: await inlineField("lesson", `${manage}/${l.slug}`, "title", l.title),
          page: l.public ? { kind: "lesson" as const, id: `${manage}/${l.slug}` } : null,
        })),
      )}
    />
  );
  return (
    <div>
      <AsideLinks title={title} list={list || undefined}>
        {shown.map((l) => (
          <li key={l.slug}>{record(l)}</li>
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
