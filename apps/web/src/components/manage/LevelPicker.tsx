"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { ArrowDown, ArrowUp, Check, ChevronDown, Pencil, Plus, Trash2, X } from "lucide-react";
import { cn } from "@electricademy/ui";
import { changeLevels, restoreLevels } from "@/lib/edits/actions";
import type { Level, LevelChange } from "@/lib/levels";
import { notify } from "./inlineStore";
import { cornerToolClass, rowToolClass } from "./styles";
import { ManageButton, manageField, StatusLine, useAction } from "./ui";

interface Track {
  slug: string;
  title: string;
  level: string | null;
}

const WIDTH = 336;
const MARGIN = 8;

/**
 * The list of levels: choosing one for `track`, and adding, renaming, ordering and deleting them. Without a track
 * it only changes the list itself.
 */
export function LevelPicker({ levels, track }: { levels: Level[]; track?: Track }) {
  const [at, setAt] = useState<{ top: number; left: number; width: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const current = levels.find((l) => l.id === track?.level);

  function toggle() {
    if (at) return setAt(null);
    const r = button.current!.getBoundingClientRect();
    const page = document.documentElement.clientWidth;
    const width = Math.min(WIDTH, page - 2 * MARGIN);
    setAt({ top: r.bottom + window.scrollY + 4, left: Math.min(Math.max(MARGIN, r.right - width), page - width - MARGIN), width });
  }
  function close(focus: boolean) {
    setAt(null);
    if (focus) button.current?.focus();
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={at !== null}
        aria-label={track ? `רמת הקושי של ${track.title}: ${current?.name ?? "לא נבחרה"}` : "עריכת רשימת הרמות"}
        title={track ? "בחירת רמת קושי" : "עריכת רשימת הרמות"}
        onClick={toggle}
        className={
          track
            ? "relative z-[2] -my-1 -ms-2 inline-flex min-h-7 items-center gap-1 rounded-full ps-2 pe-1.5 font-bold hover:bg-violet-500/20"
            : cn(cornerToolClass, "size-9")
        }
      >
        {track ? (
          <>
            {current?.name ?? "בחירת רמה"}
            <ChevronDown className="size-3.5 text-violet-600 dark:text-violet-300 [.on-dark_&]:text-violet-300" aria-hidden />
          </>
        ) : (
          <Pencil className="size-4" aria-hidden />
        )}
      </button>
      {at && createPortal(<Panel levels={levels} track={track} style={at} opener={button} onClose={close} />, document.body)}
    </>
  );
}

function Panel({ levels, track, style, opener, onClose }: { levels: Level[]; track?: Track; style: { top: number; left: number; width: number }; opener: { current: HTMLElement | null }; onClose: (focus: boolean) => void }) {
  const { busy, message, setMessage, act } = useAction();
  const [typed, setTyped] = useState("");
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const hint = useId();
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    // on a phone the keyboard would cover the list
    (window.matchMedia("(pointer: fine)").matches ? input.current : panel.current)?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ block: "nearest" });
    const outside = (e: Event) => {
      const to = e.target as Node;
      if (!panel.current?.contains(to) && !opener.current?.contains(to)) closeRef.current(false);
    };
    const resized = () => {
      // the keyboard of a phone changes the height only
      if (document.documentElement.clientWidth !== width) closeRef.current(false);
    };
    const width = document.documentElement.clientWidth;
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    window.addEventListener("resize", resized);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      window.removeEventListener("resize", resized);
    };
  }, [opener]);

  const name = typed.trim();
  const shown = levels.filter((l) => l.name.includes(name));
  const isNew = name !== "" && !levels.some((l) => l.name === name);

  async function change(what: LevelChange, text: string, done: "close" | "stay" = "stay") {
    if (busy) return;
    const r = await act(() => changeLevels(what), () => null);
    if (!r) return;
    notify({ text, undo: () => restoreLevels(r.before, r.revision) });
    if (done === "close") return onClose(true);
    setTyped("");
    setRenaming(null);
    setRemoving(null);
    // the button that was pressed may be gone
    if (!panel.current?.contains(document.activeElement)) panel.current?.focus({ preventScroll: true });
  }
  const choose = (level: Level | null) => {
    if ((level?.id ?? null) === track!.level) return onClose(true);
    void change({ type: "set", slug: track!.slug, level: level?.id ?? null }, level ? `הרמה של "${track!.title}" היא עכשיו "${level.name}".` : `ל"${track!.title}" אין עכשיו רמה.`, "close");
  };
  const add = () => void change({ type: "add", name, slug: track?.slug }, track ? `הרמה "${name}" נוספה, ו"${track.title}" שויך אליה.` : `הרמה "${name}" נוספה.`, track ? "close" : "stay");
  const remove = (l: Level) => void change({ type: "remove", id: l.id }, `הרמה "${l.name}" נמחקה.`);

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "Escape") {
      e.stopPropagation();
      if (renaming) setRenaming(null);
      else if (removing) setRemoving(null);
      else return onClose(true);
      panel.current?.focus({ preventScroll: true });
    }
    if (renaming || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
    const stops = [...panel.current!.querySelectorAll<HTMLElement>("[data-stop]")];
    const i = stops.indexOf(document.activeElement as HTMLElement);
    e.preventDefault();
    stops[Math.min(stops.length - 1, Math.max(0, i + (e.key === "ArrowDown" ? 1 : -1)))]?.focus();
  }

  const row = "flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-start font-semibold";
  const choice = cn(row, "hover:bg-violet-50 dark:hover:bg-violet-950");
  const mark = (on: boolean) => <Check className={cn("size-4 shrink-0 text-violet-700 dark:text-violet-300", !on && "invisible")} aria-hidden />;
  return (
    <div
      ref={panel}
      role="dialog"
      aria-label={track ? `רמת הקושי של ${track.title}` : "רשימת הרמות"}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      style={style}
      className="absolute z-40 scroll-mt-20 scroll-mb-24 rounded-2xl border border-slate-300 bg-white p-2 text-sm text-slate-900 shadow-xl outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (isNew && shown.length === 0) add();
          else if (track && shown.length === 1) choose(shown[0]!);
        }}
      >
        <input ref={input} data-stop value={typed} maxLength={40} aria-label="חיפוש רמה או שם לרמה חדשה" placeholder="חיפוש, או שם לרמה חדשה" onChange={(e) => { setTyped(e.target.value); setMessage(null); }} className={manageField} />
      </form>
      <ul className="mt-1 max-h-80 overflow-y-auto" aria-describedby={hint}>
        {shown.map((l) => {
          const i = levels.indexOf(l);
          if (renaming?.id === l.id) {
            const next = renaming.name.trim();
            return (
              <li key={l.id}>
                <form
                  className="flex items-center gap-1 py-1"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (next === l.name) return setRenaming(null);
                    if (next) void change({ type: "rename", id: l.id, name: next }, `שם הרמה הוא עכשיו "${next}".`);
                  }}
                >
                  <input autoFocus value={renaming.name} maxLength={40} aria-label={`שם חדש לרמה ${l.name}`} onChange={(e) => setRenaming({ id: l.id, name: e.target.value })} className={manageField} />
                  <button type="submit" disabled={busy || !next} aria-label="שמירת השם" title="שמירה" className={rowToolClass}>
                    <Check className="size-4" aria-hidden />
                  </button>
                  <button type="button" aria-label="ביטול שינוי השם" title="ביטול" className={rowToolClass} onClick={() => setRenaming(null)}>
                    <X className="size-4" aria-hidden />
                  </button>
                </form>
              </li>
            );
          }
          if (removing === l.id) {
            return (
              <li key={l.id} className="space-y-2 rounded-lg bg-violet-50 p-2 dark:bg-violet-950">
                <p>
                  למחוק את &quot;{l.name}&quot;? {l.count === 1 ? "מסלול אחד יישאר" : `${l.count} מסלולים יישארו`} בלי רמה.
                </p>
                <div className="flex gap-2">
                  <ManageButton look="solid" autoFocus disabled={busy} onClick={() => remove(l)}>
                    מחיקה
                  </ManageButton>
                  <ManageButton onClick={() => setRemoving(null)}>ביטול</ManageButton>
                </div>
              </li>
            );
          }
          const label = (
            <>
              <span className="min-w-0 break-words">{l.name}</span>
              <span className="text-xs font-normal text-slate-600 dark:text-slate-400">
                {l.count}
                <span className="sr-only"> מסלולים</span>
              </span>
            </>
          );
          return (
            <li key={l.id} className="flex items-center">
              {track ? (
                <button type="button" data-stop aria-pressed={l.id === track.level} disabled={busy} onClick={() => choose(l)} className={choice}>
                  {mark(l.id === track.level)}
                  {label}
                </button>
              ) : (
                <span className={row}>{label}</span>
              )}
              {name === "" && (
                <>
                  <button type="button" className={rowToolClass} disabled={busy || i === 0} aria-label={`להזיז למעלה: ${l.name}`} title="קל יותר" onClick={() => void change({ type: "move", id: l.id, step: -1 }, `"${l.name}" עלתה מקום אחד ברשימה.`)}>
                    <ArrowUp className="size-3.5" aria-hidden />
                  </button>
                  <button type="button" className={rowToolClass} disabled={busy || i === levels.length - 1} aria-label={`להזיז למטה: ${l.name}`} title="קשה יותר" onClick={() => void change({ type: "move", id: l.id, step: 1 }, `"${l.name}" ירדה מקום אחד ברשימה.`)}>
                    <ArrowDown className="size-3.5" aria-hidden />
                  </button>
                </>
              )}
              <button type="button" className={rowToolClass} disabled={busy} aria-label={`שינוי השם: ${l.name}`} title="שינוי השם" onClick={() => { setRemoving(null); setRenaming({ id: l.id, name: l.name }); }}>
                <Pencil className="size-3.5" aria-hidden />
              </button>
              <button type="button" className={rowToolClass} disabled={busy} aria-label={`מחיקת הרמה: ${l.name}`} title="מחיקה" onClick={() => (l.count === 0 ? remove(l) : (setRenaming(null), setRemoving(l.id)))}>
                <Trash2 className="size-3.5" aria-hidden />
              </button>
            </li>
          );
        })}
        {isNew && (
          <li className="flex">
            <button type="button" data-stop disabled={busy} onClick={add} className={cn(choice, "text-violet-800 dark:text-violet-200")}>
              <Plus className="size-4 shrink-0" aria-hidden />
              <span className="min-w-0 break-words">הוספת הרמה &quot;{name}&quot;</span>
            </button>
          </li>
        )}
        {track && name === "" && (
          <li className="flex">
            <button type="button" data-stop aria-pressed={track.level === null} disabled={busy} onClick={() => choose(null)} className={cn(choice, "font-normal")}>
              {mark(track.level === null)}
              בלי רמה
            </button>
          </li>
        )}
      </ul>
      <p id={hint} className="px-2 pt-1 text-xs text-slate-600 dark:text-slate-400">
        מהקל למעלה עד המתקדם למטה. שינוי ברשימה חל על כל המסלולים.
      </p>
      <StatusLine message={message} className="px-2 empty:hidden" />
    </div>
  );
}
