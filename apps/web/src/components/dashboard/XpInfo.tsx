"use client";

import { useEffect, useId, useRef, useState } from "react";
import { BookOpenCheck, CheckCircle2, ClipboardCheck, Flag, FlaskConical, Info, X } from "lucide-react";
import { cn } from "@electricademy/ui";
import { LESSON_XP, SIM_MODULE_XP, XP_DAILY, XP_KINDS, type XpKind } from "@/lib/xp";

/** Time to move the mouse from the number to the explanation. */
const LINGER = 250;

/**
 * The learner's XP. The mouse over it, a tap or Enter shows how XP is given. The site's own tooltip (Tooltips.tsx) is one
 * short line that a finger never gets, so this is a panel of its own: hovering shows it for as long as the mouse is there,
 * and a click keeps it open.
 */
export function XpInfo({ xp, lessons, modules, given }: { xp: number; lessons: number; modules: number; given: Record<XpKind, number> }) {
  const [open, setOpen] = useState<false | "hover" | "pinned">(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  const id = useId();

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!open) return;
    // on a phone most of it would be under the tab bar
    if (open === "pinned" && panel.current) panel.current.scrollIntoView({ block: panel.current.offsetHeight > innerHeight - 160 ? "start" : "nearest", behavior: "smooth" });
    const listeners = new AbortController();
    const { signal } = listeners;
    document.addEventListener("pointerdown", (e) => !box.current?.contains(e.target as Node) && setOpen(false), { signal });
    document.addEventListener(
      "keydown",
      (e) => {
        if (e.key !== "Escape") return;
        if (box.current?.contains(document.activeElement)) button.current?.focus();
        setOpen(false);
      },
      { signal },
    );
    return () => listeners.abort();
  }, [open]);

  return (
    <div
      ref={box}
      className="lg:relative"
      onPointerEnter={(e) => {
        clearTimeout(timer.current);
        if (e.pointerType === "mouse") timer.current = window.setTimeout(() => setOpen((o) => o || "hover"), 120);
      }}
      onPointerLeave={(e) => {
        clearTimeout(timer.current);
        if (e.pointerType === "mouse") timer.current = window.setTimeout(() => setOpen((o) => (o === "hover" ? false : o)), LINGER);
      }}
      onBlur={(e) => e.relatedTarget && !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open !== false}
        aria-controls={id}
        onClick={() => {
          clearTimeout(timer.current);
          setOpen((o) => (o === "pinned" ? false : "pinned"));
        }}
        className={cn("flex w-full items-center justify-between gap-x-6 rounded-2xl px-5 py-3 text-start ring-1 transition-colors lg:flex-col lg:items-start lg:px-7 lg:py-5", open ? "bg-white/20 ring-spark-400" : "bg-white/10 ring-white/20 hover:bg-white/15")}
      >
        <span dir="ltr" className="flex items-baseline gap-2 font-black text-spark-400">
          <span className="text-4xl leading-none tabular-nums lg:text-6xl">{xp.toLocaleString("en-US")}</span>
          <span className="text-lg lg:text-2xl">XP</span>
        </span>
        <span className="flex items-center gap-1.5 text-sm font-semibold text-white lg:mt-3">
          <Info className="size-4" aria-hidden />
          איך מקבלים XP?
        </span>
      </button>

      <div
        ref={panel}
        id={id}
        hidden={!open}
        // takes the focus of a press on its text, which would otherwise leave the box and close it
        tabIndex={-1}
        className="absolute scroll-mt-20 scroll-mb-20 outline-none md:scroll-mb-4 inset-x-0 top-full z-20 pt-3 max-lg:px-3 lg:start-auto lg:end-0 lg:w-[27rem]"
      >
        <div className="relative rounded-2xl bg-white p-5 text-slate-900 shadow-2xl ring-1 ring-slate-200 lg:p-6 dark:bg-slate-900 dark:text-slate-100 dark:ring-slate-700">
          <h2 className="pe-10 text-xl font-extrabold">איך מקבלים XP?</h2>
          <button
            type="button"
            onClick={() => {
              button.current?.focus();
              setOpen(false);
            }}
            aria-label="סגירה"
            className="absolute end-2 top-2 grid size-11 place-items-center rounded-xl text-slate-600 outline-brand-600! hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:outline-brand-300! dark:hover:bg-slate-800"
          >
            <X className="size-5" aria-hidden />
          </button>
          <p className="mt-1 text-slate-600 dark:text-slate-300">נקודות על מה שהשלמתם באתר ועל עזרה לאחרים.</p>
          <ul className="mt-4 space-y-4">
            <Rule icon={BookOpenCheck} xp={LESSON_XP} title="על כל שיעור שסימנתם כהושלם" mine={lessons === 0 ? null : lessons === 1 ? "השלמתם שיעור אחד" : `השלמתם ${lessons} שיעורים`}>
              אם מבטלים את הסימון, הנקודות יורדות.
            </Rule>
            <Rule icon={FlaskConical} xp={SIM_MODULE_XP} title="על כל מודול שהשלמתם בסימולטור" mine={modules === 0 ? null : modules === 1 ? "השלמתם מודול אחד" : `השלמתם ${modules} מודולים`}>
              פעם אחת לכל מודול, בסימולטורים שמדווחים לאתר על השלמה.
            </Rule>
            <Rule icon={ClipboardCheck} xp={XP_KINDS.exam} title="על בחינה שהשלמתם" mine={given.exam === 0 ? null : given.exam === 1 ? "קיבלתם על בחינה אחת" : `קיבלתם על ${given.exam} בחינות`}>
              בחינת רישוי עם תשובה לכל השאלות, או מבחן גמר של קורס. פעם אחת לכל סוג רישיון ולכל קורס, גם בלי ציון עובר.
            </Rule>
            <Rule icon={CheckCircle2} xp={XP_KINDS.help} title="על תשובה שעזרה למישהו" mine={given.help === 0 ? null : given.help === 1 ? "עזרתם פעם אחת" : `עזרתם ${given.help} פעמים`}>
              {`כשמי ששאל או מנהל האתר מסמן אותה ״התשובה שעזרה״, בקהילה או בדיון על שאלת רישוי. עד ${XP_DAILY.help} ביום. אם הסימון או התשובה יורדים, גם הנקודות.`}
            </Rule>
            <Rule icon={Flag} xp={XP_KINDS.feedback} title="על טעות שמצאתם באתר" mine={given.feedback === 0 ? null : given.feedback === 1 ? "דיווח אחד שלכם התקבל" : `${given.feedback} דיווחים שלכם התקבלו`}>
              כשמנהל האתר מקבל את הדיווח. מדווחים מהקישור ״ספרו לנו״ שבסוף כל תוכן, או בסימון הקטע שיש בו טעות.
            </Rule>
          </ul>
          <p className="mt-5 border-t border-slate-200 pt-4 text-sm leading-6 text-slate-600 dark:border-slate-700 dark:text-slate-300">
            <strong className="font-bold text-slate-900 dark:text-white">בלי XP כרגע:</strong> הפרקים והבחנים שבתוך הקורסים, תרגול שאלות רישוי, תיק הפרויקט והודעות שלא סומנו.
          </p>
        </div>
      </div>
    </div>
  );
}

function Rule({ icon: Icon, xp, title, mine, children }: { icon: typeof Info; xp: number; title: string; mine: string | null; children: string }) {
  return (
    <li className="flex gap-4">
      <span className="grid w-16 shrink-0 place-items-center gap-1 self-start rounded-xl bg-[#0d1a4a] py-2.5 text-spark-400">
        <Icon className="size-5" aria-hidden />
        <span dir="ltr" className="text-xl leading-none font-black">
          +{xp}
        </span>
      </span>
      <div>
        <p className="font-bold">{title}</p>
        <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">{children}</p>
        {mine && <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">{mine}</p>}
      </div>
    </li>
  );
}
