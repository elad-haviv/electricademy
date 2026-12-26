"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Check, ChevronDown, Pencil, Plus, Trash2, X } from "lucide-react";
import { cn } from "@electricademy/ui";
import { filterPill } from "@/components/categories/chip";
import { changeList, restoreList } from "@/lib/edits/actions";
import type { ListChange } from "@/lib/levels";
import { notify } from "./inlineStore";
import { rowToolClass } from "./styles";
import { ManageButton, manageField, StatusLine, useAction } from "./ui";

interface Item {
  id: string;
  name: string;
  /** Shown beside the name. */
  count: number;
  /** How many tracks it has, also when `count` is of part of them. */
  total: number;
  /** When it filters: the page with this one chosen. */
  href?: string;
  /** Not in the list itself, so there is nothing to change. */
  fixed?: boolean;
}

interface Props {
  list: "levels" | "tracks";
  items: Item[];
  /** Chooses the level of a track. */
  track?: { slug: string; title: string; level: string | null };
  /** Chooses what the page shows. */
  filter?: { label: string; value: string | null; all: { name: string; href: string } };
}

const WORDS = {
  levels: { one: "רמה", all: "הרמות", none: "בלי רמה", hint: "מהקל למעלה עד המתקדם למטה. שינוי ברשימה חל על כל המסלולים." },
  tracks: { one: "קטגוריה", all: "הקטגוריות", none: "תחת \"נושאים נוספים\"", hint: "הסדר כאן הוא הסדר בעמוד המסלולים. קטגוריה ריקה לא מוצגת למבקרים." },
};

const WIDTH = 376;
const MARGIN = 8;

/**
 * For the site's managers: the levels, or the categories of the tracks, as a menu to choose from, with the tools that
 * add, rename, order and delete them in the menu itself. Give it `track` or `filter`.
 */
export function ListMenu(props: Props) {
  const { items, track, filter } = props;
  const [at, setAt] = useState<{ top: number; left: number; width: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const current = items.find((i) => i.id === (track ? track.level : filter?.value));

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

  const common = { ref: button, type: "button", "aria-haspopup": "dialog", "aria-expanded": at !== null, onClick: toggle } as const;
  return (
    <>
      {track ? (
        <button
          {...common}
          aria-label={`רמת הקושי של ${track.title}: ${current?.name ?? "לא נבחרה"}`}
          title="בחירת רמת קושי"
          className="relative z-[2] -my-1 -ms-2 inline-flex min-h-7 items-center gap-1 rounded-full ps-2 pe-1.5 font-bold hover:bg-violet-500/20"
        >
          {current?.name ?? "בחירת רמה"}
          <ChevronDown className="size-3.5 text-violet-600 dark:text-violet-300 [.on-dark_&]:text-violet-300" aria-hidden />
        </button>
      ) : (
        <button {...common} aria-label={`${filter!.label}: ${current?.name ?? filter!.all.name}`} className={cn(filterPill(current !== undefined), "gap-2 ps-4 pe-3")}>
          <span className="truncate">{current ? `${current.name} (${current.count})` : filter!.all.name}</span>
          <ChevronDown className={cn("size-4 shrink-0", current ? "text-violet-300 dark:text-violet-700" : "text-violet-600 dark:text-violet-300")} aria-hidden />
        </button>
      )}
      {at && createPortal(<Panel {...props} style={at} opener={button} onClose={close} />, document.body)}
    </>
  );
}

function Panel({ list, items, track, filter, style, opener, onClose }: Props & { style: { top: number; left: number; width: number }; opener: { current: HTMLElement | null }; onClose: (focus: boolean) => void }) {
  const { busy, message, setMessage, act } = useAction();
  const router = useRouter();
  const words = WORDS[list];
  const [typed, setTyped] = useState("");
  /** The name of a new one, typed at the end of the list. */
  const [adding, setAdding] = useState<string | null>(null);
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
  const shown = items.filter((l) => l.name.includes(name));
  const isNew = name !== "" && !items.some((l) => l.name === name);
  const movable = items.filter((l) => !l.fixed);
  const chosen = track ? track.level : filter!.value;

  async function change(what: ListChange, text: string, done: "close" | "stay" = "stay") {
    if (busy) return;
    const r = await act(() => changeList(list, what), () => null);
    if (!r) return;
    notify({ text, undo: () => restoreList(list, r.before, r.revision) });
    if (done === "close") return onClose(true);
    setTyped("");
    setAdding(null);
    setRenaming(null);
    setRemoving(null);
    // the button that was pressed may be gone
    if (!panel.current?.contains(document.activeElement)) panel.current?.focus({ preventScroll: true });
  }
  const choose = (item: Item | null) => {
    if ((item?.id ?? null) === chosen) return onClose(true);
    if (filter) {
      router.push(item?.href ?? filter.all.href, { scroll: false });
      return onClose(true);
    }
    void change({ type: "set", slug: track!.slug, to: item?.id ?? null }, item ? `הרמה של "${track!.title}" היא עכשיו "${item.name}".` : `ל"${track!.title}" אין עכשיו רמה.`, "close");
  };
  const add = (newName: string) =>
    void change({ type: "add", name: newName, slug: track?.slug }, track ? `ה${words.one} "${newName}" נוספה, ו"${track.title}" שויך אליה.` : `ה${words.one} "${newName}" נוספה.`, track ? "close" : "stay");
  const remove = (l: Item) => void change({ type: "remove", id: l.id }, `ה${words.one} "${l.name}" נמחקה.`);

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "Escape") {
      e.stopPropagation();
      if (adding !== null) setAdding(null);
      else if (renaming) setRenaming(null);
      else if (removing) setRemoving(null);
      else return onClose(true);
      panel.current?.focus({ preventScroll: true });
    }
    if (renaming || adding !== null || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
    const stops = [...panel.current!.querySelectorAll<HTMLElement>("[data-stop]")];
    const i = stops.indexOf(document.activeElement as HTMLElement);
    e.preventDefault();
    stops[Math.min(stops.length - 1, Math.max(0, i + (e.key === "ArrowDown" ? 1 : -1)))]?.focus();
  }

  const choice = "flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-start font-semibold hover:bg-violet-50 dark:hover:bg-violet-950";
  const mark = (on: boolean) => <Check className={cn("size-4 shrink-0 text-violet-700 dark:text-violet-300", !on && "invisible")} aria-hidden />;
  return (
    <div
      ref={panel}
      role="dialog"
      aria-label={track ? `רמת הקושי של ${track.title}` : filter!.label}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      style={style}
      className="absolute z-40 scroll-mt-20 scroll-mb-24 rounded-2xl border border-slate-300 bg-white p-2 text-sm text-slate-900 shadow-xl outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (isNew && shown.length === 0) add(name);
          else if (shown.length === 1) choose(shown[0]!);
        }}
      >
        <input ref={input} data-stop value={typed} maxLength={60} aria-label={`חיפוש ${words.one}, או שם ל${words.one} חדשה`} placeholder={`חיפוש, או שם ל${words.one} חדשה`} onChange={(e) => { setTyped(e.target.value); setMessage(null); }} className={manageField} />
      </form>
      <ul className="mt-1 max-h-[min(30rem,60dvh)] overflow-y-auto" aria-describedby={hint}>
        {filter && name === "" && (
          <li className="flex">
            <button type="button" data-stop aria-pressed={chosen === null} onClick={() => choose(null)} className={choice}>
              {mark(chosen === null)}
              {filter.all.name}
            </button>
          </li>
        )}
        {shown.map((l) => {
          const i = movable.indexOf(l);
          if (renaming?.id === l.id) {
            const next = renaming.name.trim();
            return (
              <li key={l.id}>
                <form
                  className="flex items-center gap-1 py-1"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (next === l.name) return setRenaming(null);
                    if (next) void change({ type: "rename", id: l.id, name: next }, `שם ה${words.one} הוא עכשיו "${next}".`);
                  }}
                >
                  <input autoFocus value={renaming.name} maxLength={60} aria-label={`שם חדש ל${words.one} ${l.name}`} onChange={(e) => setRenaming({ id: l.id, name: e.target.value })} className={manageField} />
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
                  למחוק את &quot;{l.name}&quot;? {l.total === 1 ? "מסלול אחד יישאר" : `${l.total} מסלולים יישארו`} {words.none}.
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
              <button type="button" data-stop aria-pressed={l.id === chosen} disabled={busy} onClick={() => choose(l)} className={choice}>
                {mark(l.id === chosen)}
                {label}
              </button>
              {name === "" && !l.fixed && (
                <>
                  <button type="button" className={rowToolClass} disabled={busy || i === 0} aria-label={`להזיז למעלה: ${l.name}`} title="למעלה" onClick={() => void change({ type: "move", id: l.id, step: -1 }, `"${l.name}" עלתה מקום אחד ברשימה.`)}>
                    <ArrowUp className="size-3.5" aria-hidden />
                  </button>
                  <button type="button" className={rowToolClass} disabled={busy || i === movable.length - 1} aria-label={`להזיז למטה: ${l.name}`} title="למטה" onClick={() => void change({ type: "move", id: l.id, step: 1 }, `"${l.name}" ירדה מקום אחד ברשימה.`)}>
                    <ArrowDown className="size-3.5" aria-hidden />
                  </button>
                </>
              )}
              {!l.fixed && (
                <>
                  <button type="button" className={rowToolClass} disabled={busy} aria-label={`שינוי השם: ${l.name}`} title="שינוי השם" onClick={() => { setRemoving(null); setAdding(null); setRenaming({ id: l.id, name: l.name }); }}>
                    <Pencil className="size-3.5" aria-hidden />
                  </button>
                  <button type="button" className={rowToolClass} disabled={busy} aria-label={`מחיקת ה${words.one}: ${l.name}`} title="מחיקה" onClick={() => (l.total === 0 ? remove(l) : (setRenaming(null), setRemoving(l.id)))}>
                    <Trash2 className="size-3.5" aria-hidden />
                  </button>
                </>
              )}
            </li>
          );
        })}
        {isNew && (
          <li className="flex">
            <button type="button" data-stop disabled={busy} onClick={() => add(name)} className={cn(choice, "text-violet-800 dark:text-violet-200")}>
              <Plus className="size-4 shrink-0" aria-hidden />
              <span className="min-w-0 break-words">הוספת ה{words.one} &quot;{name}&quot;</span>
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
        {name === "" && (
          <li className="flex">
            {adding === null ? (
              <button type="button" data-stop disabled={busy} onClick={() => { setRenaming(null); setRemoving(null); setAdding(""); }} className={cn(choice, "text-violet-800 dark:text-violet-200")}>
                <Plus className="size-4 shrink-0" aria-hidden />
                {words.one} חדשה
              </button>
            ) : (
              <form
                className="flex flex-1 items-center gap-1 py-1"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (adding.trim()) add(adding.trim());
                }}
              >
                <input autoFocus value={adding} maxLength={60} aria-label={`שם ה${words.one} החדשה`} placeholder={`שם ה${words.one} החדשה`} onChange={(e) => setAdding(e.target.value)} className={manageField} />
                <button type="submit" disabled={busy || !adding.trim()} aria-label="הוספה" title="הוספה" className={rowToolClass}>
                  <Check className="size-4" aria-hidden />
                </button>
                <button type="button" aria-label="ביטול ההוספה" title="ביטול" className={rowToolClass} onClick={() => setAdding(null)}>
                  <X className="size-4" aria-hidden />
                </button>
              </form>
            )}
          </li>
        )}
      </ul>
      <p id={hint} className="px-2 pt-1 text-xs text-slate-600 dark:text-slate-400">
        {words.hint}
      </p>
      <StatusLine message={message} className="px-2 empty:hidden" />
    </div>
  );
}
