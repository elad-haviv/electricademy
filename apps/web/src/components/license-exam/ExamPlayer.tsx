"use client";

import { useEffect, type ReactNode, type Ref } from "react";
import { X } from "lucide-react";
import { cn } from "@electricademy/ui";

/** The one start button of a setup page: in its card on wide screens, always in reach above the tab bar on phones (but not under the cookie notice, which is there too until it is answered). */
export const startButton =
  "mt-5 min-h-13 w-full text-lg! max-lg:fixed max-lg:inset-x-4 max-lg:bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] max-lg:z-20 max-lg:mt-0 max-lg:w-auto max-lg:shadow-[0_0_0_6px_#020617] md:max-lg:bottom-4 [body:has([data-consent-banner])_&]:static! [body:has([data-consent-banner])_&]:mt-5! [body:has([data-consent-banner])_&]:w-full!";

/** Brings a refused start into view: on phones the notice is far from the button. */
export const showNotice = () => requestAnimationFrame(() => document.getElementById("start-notice")?.scrollIntoView({ block: "center" }));

/**
 * The full-window frame of an exam and of a practice round, like the lesson's player: a slim navy bar that stays in
 * sight, the map of the questions beside (right; below lg the screens bring their own), and the question on a light
 * page. Quiet on purpose: no pictures and no moving line while someone is being tested.
 */
export function ExamPlayer({
  onExit,
  exitLabel,
  title,
  status,
  share,
  shareLabel,
  panel,
  panelLabel,
  panelRef,
  bottom,
  topRef,
  children,
}: {
  onExit: () => void;
  exitLabel: string;
  title: ReactNode;
  /** At the end of the bar, such as the clock. */
  status?: ReactNode;
  /** 0 to 1: how much was answered. */
  share: number;
  shareLabel: string;
  panel: ReactNode;
  panelLabel: string;
  panelRef?: Ref<HTMLElement>;
  /** The phone's bar of actions. */
  bottom: ReactNode;
  topRef?: Ref<HTMLDivElement>;
  children: ReactNode;
}) {
  // focus mode: the site's header, tab bar and footer are hidden meanwhile
  useEffect(() => {
    document.body.dataset.examFocus = "true";
    return () => {
      delete document.body.dataset.examFocus;
    };
  }, []);
  return (
    <div ref={topRef} data-player className="bleed -mt-6 -mb-10 md:-mb-16">
      <div className="night sticky top-0 z-30 border-b border-slate-800 bg-slate-950">
        <div className="flex h-14 items-center gap-2 px-2 lg:px-4">
          <button type="button" onClick={onExit} aria-label={exitLabel} className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-slate-800">
            <X className="size-5" aria-hidden />
          </button>
          <h2 className="min-w-0 flex-1 truncate font-bold tabular-nums">{title}</h2>
          {status}
        </div>
        <div role="progressbar" aria-label={shareLabel} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)} className="absolute inset-x-0 -bottom-px h-[3px]">
          <div className="h-full origin-right bg-brand-400 transition-transform" style={{ transform: `scaleX(${share})` }} />
        </div>
      </div>
      <div className="lg:grid lg:grid-cols-[20rem_minmax(0,1fr)]">
        <aside ref={panelRef} tabIndex={-1} aria-label={panelLabel} className="night hidden bg-slate-950 p-5 outline-none lg:sticky lg:top-14 lg:col-start-1 lg:row-start-1 lg:flex lg:h-[calc(100dvh-3.5rem)] lg:flex-col lg:gap-5 lg:overflow-y-auto lg:border-e lg:border-slate-800">
          {panel}
        </aside>
        <div className="min-h-[calc(100dvh-3.5rem)] min-w-0 bg-[#f7fafe] px-4 pt-6 pb-28 lg:col-start-2 lg:row-start-1 lg:px-10 lg:py-12 dark:bg-slate-950">
          <div className="mx-auto max-w-[52rem] space-y-6 lg:[&_[data-stem]]:text-xl">{children}</div>
        </div>
      </div>
      <div className="night fixed inset-x-0 bottom-0 z-30 border-t border-slate-800 bg-slate-950 pb-[env(safe-area-inset-bottom)] lg:hidden">{bottom}</div>
    </div>
  );
}

/** One question on the map. */
export function MapCell({ i, label, current, look, mark, onClick }: { i: number; label: string; current: boolean; look: "empty" | "answered" | "right" | "wrong"; mark?: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={current ? "step" : undefined}
      aria-label={label}
      className={cn(
        "relative grid h-11 place-items-center rounded-lg text-sm font-bold tabular-nums",
        look === "empty" && "bg-slate-800 hover:bg-slate-700",
        look === "answered" && "bg-brand-400 text-slate-950",
        look === "right" && "bg-emerald-400 text-slate-950",
        look === "wrong" && "bg-rose-400 text-slate-950",
        current && "ring-3! ! ring-offset-2 ring-offset-slate-950",
      )}
    >
      {i + 1}
      {mark && <span aria-hidden className="absolute -end-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-slate-950 text-spark-300 [&_svg]:size-3.5">{mark}</span>}
    </button>
  );
}

/** What the looks on the map mean. */
export function MapKey({ items }: { items: { look: string; name: string; icon?: ReactNode }[] }) {
  return (
    <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-300">
      {items.map((k) => (
        <span key={k.name} className="flex items-center gap-1.5">
          {k.icon ?? <span aria-hidden className={cn("size-3.5 rounded", k.look)} />} {k.name}
        </span>
      ))}
    </p>
  );
}

/** A choice of one among a few, as large cards. */
export function ChoiceCards<T extends string | number>({ name, legend, value, options, onChange, className }: { name: string; legend: string; value: T; options: { value: T; title: string; note?: string }[]; onChange: (v: T) => void; className?: string }) {
  return (
    <fieldset>
      <legend className="mb-3 text-xl font-black">{legend}</legend>
      <div className={cn("grid gap-3", className)}>
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              "flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl p-4 transition has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-spark-400",
              value === o.value ? "bg-[#1b3a86] picked [--picked:var(--color-brand-400)]" : "bg-slate-900 hover:bg-slate-800",
            )}
          >
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="sr-only" />
            <span aria-hidden className={cn("grid size-5 shrink-0 place-items-center rounded-full ring-2", value === o.value ? "ring-brand-400" : "ring-slate-500")}>
              {value === o.value && <span className="size-2.5 rounded-full bg-brand-400" />}
            </span>
            <span>
              <span className="block font-bold">{o.title}</span>
              {o.note && <span className="text-sm text-slate-300">{o.note}</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
