"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { cn } from "@electricademy/ui";
import { Modal } from "@/components/Modal";
import { currentChoices } from "@/lib/consent/store";
import { unitTasks, type UnitTask } from "@/lib/finalProjectUnits";
import { FileParts } from "./FileParts";
import { useProject } from "./ProjectContext";
import { useTicks } from "./useStored";

/**
 * The frame of a course lesson: a bar that says where the learner is, the lesson, and the project file beside it.
 * From lg up the file is a column that pushes the lesson aside and can be minimised; below that it is a sheet,
 * opened from the bar. The bar then stays at the top in place of the site header (globals.css), so nothing floats over the lesson.
 */

const PANEL_KEY = "electricademy.project-panel.v1";
/** Chosen on this visit; survives moving between lessons even when the browser may not keep it. */
let chosen: boolean | null = null;
const listeners = new Set<() => void>();
function remembered(): boolean | null {
  if (chosen !== null) return chosen;
  try {
    const stored = currentChoices().functional ? window.localStorage.getItem(PANEL_KEY) : null;
    return stored === null ? null : stored === "open";
  } catch {
    return null;
  }
}
function remember(open: boolean) {
  chosen = open;
  try {
    if (currentChoices().functional) window.localStorage.setItem(PANEL_KEY, open ? "open" : "closed");
  } catch {
    /* storage blocked: remembered for this visit */
  }
  for (const l of listeners) l();
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

const PanelContext = createContext<{ open: boolean; show: () => void }>({ open: false, show: () => {} });
/** Is the file shown as a column beside the lesson? */
export const usePanelOpen = () => useContext(PanelContext).open;

export function OpenProjectButton({ children, className }: { children: ReactNode; className?: string }) {
  const { show } = useContext(PanelContext);
  return (
    <button type="button" onClick={show} className={className}>
      {children}
    </button>
  );
}

export interface ShellPlace {
  trackHref: string;
  unit: string;
  unitLabel: string;
  unitTitle: string;
  lesson: number;
  lessons: number;
  /** The table or card the learner edits in this unit: on this page, or in another lesson. */
  editor: { onPage: boolean; href: string | null; label: string } | null;
}

export function CourseShell({ place, children }: { place: ShellPlace; children: ReactNode }) {
  const saved = useSyncExternalStore(subscribe, remembered, () => null);
  // Beside a lesson to read the file starts open; where the learner fills in a table, the table gets the width.
  const open = saved ?? !place.editor?.onPage;
  const [sheet, setSheet] = useState(false);
  const fromCheck = useSearchParams()?.get("from") === "check";
  const toggle = useRef<HTMLButtonElement>(null);
  const sheetButton = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const { live, started, incomplete, reasons } = useProject();
  const tasks = unitTasks(place.unit, live, { started, incomplete, reasons });
  const [ticked, tick] = useTicks(`fp-tasks-${place.unit}`);
  const isDone = (t: UnitTask) => t.done ?? ticked.has(t.id);
  const count = `${tasks.filter(isDone).length}/${tasks.length}`;

  const show = () => {
    if (window.matchMedia("(min-width: 64rem)").matches) remember(true);
    else setSheet(true);
  };
  const minimise = () => {
    remember(false);
    toggle.current?.focus();
  };
  useEffect(() => {
    // The sheet belongs to the narrow layout; a window made wider gets the column instead.
    const query = window.matchMedia("(min-width: 64rem)");
    const close = () => query.matches && setSheet(false);
    query.addEventListener("change", close);
    return () => query.removeEventListener("change", close);
  }, []);

  const contents = <PanelContents place={place} tasks={tasks} isDone={isDone} tick={tick} onGo={() => setSheet(false)} />;
  const badge = (
    <bdi dir="ltr" className="font-mono" aria-label={`${count.replace("/", " מתוך ")} משימות בוצעו`}>
      {count}
    </bdi>
  );

  return (
    <PanelContext value={{ open, show }}>
      <nav
        aria-label="מיקום בקורס"
        data-course-bar
        className="sticky top-0 z-20 -mx-4 mb-5 flex items-center gap-x-3 bg-slate-900 px-4 py-1 text-sm text-white lg:top-[4.5rem] lg:mx-0 lg:rounded-xl lg:px-3 dark:bg-slate-800"
      >
        <Link href={place.trackHref} className="inline-flex min-h-11 items-center font-bold whitespace-nowrap text-spark-300">
          {place.unitLabel}
        </Link>
        <span className="hidden min-w-0 flex-1 truncate sm:block">{place.unitTitle}</span>
        <span className="flex-1 whitespace-nowrap sm:flex-none">
          שיעור {place.lesson} מתוך {place.lessons}
        </span>
        <button
          ref={toggle}
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => remember(!open)}
          className="hidden min-h-11 items-center gap-2 rounded-lg px-3 font-semibold ring-1 ring-white/40 ring-inset hover:bg-white/10 lg:inline-flex"
        >
          <span aria-hidden>{open ? "⇤" : "⇥"}</span>
          {open ? "מזעור התיק" : "תיק הפרויקט"} {badge}
        </button>
        <button
          ref={sheetButton}
          type="button"
          onClick={(e) => {
            // Safari leaves the focus in the field being typed in; closing the file would then open the keyboard again.
            e.currentTarget.focus();
            setSheet(true);
          }}
          aria-haspopup="dialog"
          className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 font-semibold whitespace-nowrap ring-1 ring-white/40 ring-inset lg:hidden"
        >
          תיק הפרויקט {badge}
        </button>
      </nav>

      <div className={cn(open && "lg:grid lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-6 xl:grid-cols-[minmax(0,1fr)_20rem] xl:gap-8")}>
        <article data-panel={open ? "open" : "closed"} className={cn("group/lesson mx-auto w-full max-w-3xl", open && "lg:max-w-none")}>
          {fromCheck && (
            <p className="mb-4 flex flex-wrap items-center justify-between gap-x-4 rounded-xl bg-brand-50 px-4 py-1 text-sm ring-1 ring-brand-300 dark:bg-brand-950/50 dark:ring-brand-800">
              הגעתם מבדיקת העקביות. תקנו כאן, וחזרו לראות שהסתירה נעלמה.
              <Link href="/tracks/final-project/finish/own-project#consistency" className="inline-flex min-h-11 items-center font-semibold text-brand-700 underline dark:text-brand-300">
                חזרה לבדיקה
              </Link>
            </p>
          )}
          {children}
        </article>
        <aside
          id={panelId}
          aria-label="תיק הפרויקט"
          hidden={!open}
          onKeyDown={(e) => {
            if (e.key === "Escape") minimise();
          }}
          className={cn("max-lg:hidden", open && "sticky top-[8.75rem] max-h-[calc(100dvh-9.75rem)] self-start overflow-y-auto overscroll-contain rounded-(--radius-card) bg-white ring-1 ring-slate-300 dark:bg-slate-900 dark:ring-slate-700")}
        >
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white ps-4 pe-1 dark:border-slate-700 dark:bg-slate-900">
            <h2 className="font-bold">תיק הפרויקט שלי</h2>
            <button type="button" onClick={minimise} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-brand-700 dark:text-brand-300">
              מזעור
            </button>
          </div>
          {contents}
        </aside>
      </div>

      {sheet && (
        <Modal title="תיק הפרויקט שלי" variant="sheet" returnFocus={sheetButton} onClose={() => setSheet(false)}>
          <div className="max-h-[75dvh] overflow-y-auto overscroll-contain">{contents}</div>
        </Modal>
      )}
    </PanelContext>
  );
}

function PanelContents({ place, tasks, isDone, tick, onGo }: { place: ShellPlace; tasks: UnitTask[]; isDone: (t: UnitTask) => boolean; tick: (id: string) => void; onGo: () => void }) {
  const editor = place.editor;
  const link = "inline-flex min-h-11 items-center font-semibold text-brand-700 underline dark:text-brand-300";
  return (
    <div className="space-y-5 p-4">
      <section>
        <h3 className="mb-1 text-sm font-bold">מה מצופה ממני ביחידה</h3>
        <ul>
          {tasks.map((t) => {
            const done = isDone(t);
            const mark = (
              <span aria-hidden className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-xs font-bold", done ? "bg-emerald-700 text-white" : "ring-2 ring-slate-400 ring-inset dark:ring-slate-500")}>
                {done && "✓"}
              </span>
            );
            return (
              <li key={t.id} className="text-sm">
                {t.done === undefined ? (
                  <label className="flex min-h-11 cursor-pointer items-center gap-2.5">
                    <input type="checkbox" checked={done} onChange={() => tick(t.id)} className="size-5 shrink-0 accent-emerald-700" />
                    <span>
                      {t.text} <span className="text-xs text-slate-600 dark:text-slate-400">(סמנו בעצמכם)</span>
                    </span>
                  </label>
                ) : (
                  <span className="flex items-start gap-2.5 py-1.5">
                    {mark}
                    <span>
                      <span className="sr-only">{done ? "בוצע: " : "עוד לא: "}</span>
                      {t.text}
                      {t.detail && (
                        <span className="text-slate-600 dark:text-slate-400">
                          {" "}
                          {/^\d+\/\d+$/.test(t.detail) ? <bdi dir="ltr" className="font-mono text-xs">{t.detail}</bdi> : <span className="block text-xs">{t.detail}</span>}
                        </span>
                      )}
                    </span>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </section>
      <section>
        <h3 className="mb-2 text-sm font-bold">מה יש לי עד עכשיו</h3>
        <FileParts unit={place.unit} tableOnPage={place.unit === "loads" && Boolean(editor?.onPage)} onGo={onGo} />
      </section>
      <p className="flex flex-wrap gap-x-5 border-t border-slate-200 pt-2 text-sm dark:border-slate-700">
        {editor &&
          (editor.onPage ? (
            <a href={editor.href!} onClick={onGo} className={link}>
              {editor.label} ↓
            </a>
          ) : (
            editor.href && (
              <Link href={editor.href} className={link}>
                {editor.label}
              </Link>
            )
          ))}
        <Link href="/my-project" className={link}>
          לכל התיק
        </Link>
      </p>
    </div>
  );
}
