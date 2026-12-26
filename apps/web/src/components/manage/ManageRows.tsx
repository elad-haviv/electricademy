"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { GripVertical, Pencil, Trash2 } from "lucide-react";
import { cn } from "@electricademy/ui";
import { Modal } from "@/components/Modal";
import { getItemInfo, moveSection, removeSection, saveField, setPublic, undoLast } from "@/lib/edits/actions";
import type { ItemInfo } from "@/lib/edits/info";
import { editKey, headingKey } from "@/lib/edits/keys";
import { dropTexts, inlineStore, notify, type InlineField } from "./inlineStore";
import { PencilText } from "./PencilText";
import { rowToolClass } from "./styles";
import { call, ManageButton, StatusLine, useAction } from "./ui";

/** A record of the side column of a reading page. */
export interface ManageRow {
  key: string;
  name: string;
  /** The record as a visitor sees it. */
  content: ReactNode;
  /** Its text, to be typed over in place; or the address of the editor where it can be changed. */
  edit: InlineField | string;
  /** The page it leads to, which the bin hides from visitors. null: it is hidden already. A section has none. */
  page?: { kind: "lesson" | "article"; id: string } | null;
}

/** What the rows are, and so what moving and removing one of them means. */
export type RowsOf =
  /** The sections of the text on this page. */
  | { type: "sections"; kind: "lesson" | "article"; id: string; revision: number }
  /** Lessons of a module; `slugs` is the whole module, and the rows are part of it, from `offset` on. */
  | { type: "lessons"; module: string; slugs: string[]; offset: number; revision: number }
  /** Pages in an order of their own. */
  | { type: "pages" };

/** The records of the side column with the owner's tools: a pencil, a bin, and a handle that moves the record. */
export function ManageRows({ rows, of, ordered = false, className }: { rows: ManageRow[]; of: RowsOf; ordered?: boolean; className?: string }) {
  const List = ordered ? "ol" : "ul";
  const list = useRef<HTMLOListElement & HTMLUListElement>(null);
  /** The row in the hand, and the gap it would drop into. */
  const [drag, setDrag] = useState<{ from: number; gap: number } | null>(null);
  const [removing, setRemoving] = useState<{ row: ManageRow; index: number } | null>(null);
  const [busy, setBusy] = useState(false);

  // the new order shows at once, until the page comes back with it
  const revision = of.type === "pages" ? 0 : of.revision;
  const now = [revision, ...rows.map((r) => r.key)].join("\n");
  const [moved, setMoved] = useState<{ was: string; keys: string[] } | null>(null);
  if (moved && moved.was !== now) setMoved(null);
  const shown = moved?.was === now ? moved.keys.map((k) => rows.find((r) => r.key === k)!) : rows;

  useEffect(() => {
    if (!drag) return;
    const cancel = (e: KeyboardEvent) => e.key === "Escape" && setDrag(null);
    window.addEventListener("keydown", cancel);
    return () => window.removeEventListener("keydown", cancel);
  }, [drag]);

  // what was typed over a heading means nothing once another heading stands in its place
  const names = JSON.stringify(rows.map((r) => (typeof r.edit === "string" ? null : [r.edit.id, r.edit.start])));
  const sections = of.type === "sections";
  useEffect(() => {
    if (!sections) return;
    const start = new Map((JSON.parse(names) as ([string, string] | null)[]).filter((n) => n !== null));
    const lost = [...inlineStore.get().pending.values()].filter((p) => start.has(p.key) && p.revision < revision && p.from !== start.get(p.key));
    if (!lost.length) return;
    dropTexts(lost.map((p) => p.key));
    notify({ text: `הטקסט השתנה, ולכן כותרות שהוקלדו ולא נשמרו בוטלו: ${lost.map((p) => p.text).join(", ")}`, error: true });
  }, [names, revision, sections]);

  /** Headings that were typed and not saved are known by their place, so nothing may move under them. */
  function headingsWait(): boolean {
    if (of.type !== "sections") return false;
    const prefix = headingKey(of.kind, of.id, 0).slice(0, -1);
    if (![...inlineStore.get().pending.keys()].some((k) => k.startsWith(prefix))) return false;
    notify({ text: "קודם שומרים או מבטלים את הכותרות שהוקלדו כאן.", error: true });
    return true;
  }

  async function move(from: number, to: number) {
    if (busy || moved || of.type === "pages" || to === from || to < 0 || to >= rows.length || headingsWait()) return;
    const next = [...rows];
    const [row] = next.splice(from, 1);
    next.splice(to, 0, row!);
    setMoved({ was: now, keys: next.map((r) => r.key) });
    setBusy(true);
    notify(null);
    let key: string;
    const r = await call(() => {
      if (of.type === "sections") {
        key = editKey(of.kind, of.id, "body");
        return moveSection({ kind: of.kind, id: of.id, index: from, name: row!.name, to, revision: of.revision });
      }
      key = editKey("module", of.module, "order");
      const slugs = [...of.slugs];
      const [slug] = slugs.splice(of.offset + from, 1);
      slugs.splice(of.offset + to, 0, slug!);
      return saveField({ key, value: slugs, revision: of.revision, mode: "publish" });
    });
    setBusy(false);
    if (!r.ok) {
      setMoved(null);
      return notify({ text: r.error, error: true });
    }
    notify({ text: `${row!.name}: עבר למקום ${to + 1} מתוך ${rows.length}.`, undo: () => undoLast(key, r.revision) });
  }

  function gapAt(y: number): number {
    const items = [...(list.current?.children ?? [])];
    return items.filter((li) => {
      const box = li.getBoundingClientRect();
      return box.top + box.height / 2 < y;
    }).length;
  }
  function onDrag(e: PointerEvent<HTMLButtonElement>) {
    if (!drag) return;
    const column = e.currentTarget.closest<HTMLElement>("[data-reading-aside]");
    if (column) {
      const box = column.getBoundingClientRect();
      if (e.clientY < box.top + 40) column.scrollTop -= 12;
      else if (e.clientY > box.bottom - 40) column.scrollTop += 12;
    }
    setDrag({ from: drag.from, gap: gapAt(e.clientY) });
  }
  function onDrop() {
    if (!drag) return;
    setDrag(null);
    void move(drag.from, drag.gap > drag.from ? drag.gap - 1 : drag.gap);
  }

  return (
    <>
      <List ref={list} className={className} aria-busy={busy}>
        {shown.map((row, i) => (
          <li
            key={row.key}
            className={cn(
              "relative flex items-start",
              drag?.from === i && "opacity-50",
              // where the row in the hand would land
              drag?.gap === i && "before:absolute before:inset-x-0 before:-top-px before:z-[1] before:h-0.5 before:bg-violet-600 dark:before:bg-violet-300",
              drag?.gap === rows.length && i === rows.length - 1 && "after:absolute after:inset-x-0 after:-bottom-px after:z-[1] after:h-0.5 after:bg-violet-600 dark:after:bg-violet-300",
            )}
          >
            {of.type !== "pages" && rows.length > 1 && (
              <button
                type="button"
                aria-label={`הזזה: ${row.name}. חץ למעלה או למטה מזיז`}
                title="גוררים למעלה או למטה"
                onPointerDown={(e) => {
                  if (e.button !== 0 || busy || headingsWait()) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDrag({ from: i, gap: i });
                }}
                onPointerMove={onDrag}
                onPointerUp={onDrop}
                onPointerCancel={() => setDrag(null)}
                onKeyDown={(e) => {
                  if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
                  e.preventDefault();
                  void move(i, i + (e.key === "ArrowUp" ? -1 : 1));
                }}
                className={cn(rowToolClass, "touch-none", drag ? "cursor-grabbing" : "cursor-grab")}
              >
                <GripVertical className="size-4" aria-hidden />
              </button>
            )}
            {typeof row.edit === "string" ? (
              <>
                <div className="min-w-0 flex-1">{row.content}</div>
                <Link href={row.edit} aria-label={`עריכת הכותרת בעורך התוכן: ${row.name}`} title="עריכה בעורך התוכן" className={rowToolClass}>
                  <Pencil className="size-3.5" aria-hidden />
                </Link>
              </>
            ) : (
              <PencilText row field={row.edit}>
                {row.content}
              </PencilText>
            )}
            {row.page !== null && (
              <button
                type="button"
                aria-label={`${row.page ? "הסתרה מהאתר" : "מחיקת הקטע"}: ${row.name}`}
                title={row.page ? "הסתרה מהאתר" : "מחיקת הקטע"}
                disabled={busy}
                onClick={() => !headingsWait() && setRemoving({ row, index: i })}
                className={rowToolClass}
              >
                <Trash2 className="size-3.5" aria-hidden />
              </button>
            )}
          </li>
        ))}
      </List>
      {removing &&
        createPortal(
          removing.row.page ? (
            <HidePage page={removing.row.page} name={removing.row.name} onClose={() => setRemoving(null)} />
          ) : of.type === "sections" ? (
            <RemoveSection of={of} index={removing.index} name={removing.row.name} last={removing.index === rows.length - 1} onClose={() => setRemoving(null)} />
          ) : null,
          document.body,
        )}
    </>
  );
}

function RemoveSection({ of, index, name, last, onClose }: { of: Extract<RowsOf, { type: "sections" }>; index: number; name: string; last: boolean; onClose: () => void }) {
  const { busy, message, act } = useAction();
  async function remove() {
    const r = await act(() => removeSection({ kind: of.kind, id: of.id, index, name, revision: of.revision }), () => null);
    if (!r) return;
    notify({ text: `הקטע "${name}" נמחק.`, undo: () => undoLast(editKey(of.kind, of.id, "body"), r.revision) });
    onClose();
  }
  return (
    <Modal title="למחוק את הקטע?" onClose={onClose}>
      <div className="space-y-4 px-5 pb-5 leading-7">
        <p className="font-bold">{name}</p>
        <p>
          יימחק כל מה שיש מהכותרת הזאת ועד {last ? "סוף הטקסט" : "הכותרת הבאה"}, כולל תמונות ותרגילים. אפשר לבטל מיד אחרי המחיקה, וגם אחר כך דרך ההיסטוריה.
        </p>
        <div className="flex flex-wrap gap-2">
          <ManageButton look="solid" disabled={busy} onClick={remove}>
            {busy ? "מוחק..." : "מחיקת הקטע"}
          </ManageButton>
          <ManageButton data-autofocus onClick={onClose}>
            לא למחוק
          </ManageButton>
        </div>
        <StatusLine message={message} />
      </div>
    </Modal>
  );
}

/** A page is taken off the site by hiding it: its text, and the progress of whoever studied it, stay. */
function HidePage({ page, name, onClose }: { page: { kind: "lesson" | "article"; id: string }; name: string; onClose: () => void }) {
  const [info, setInfo] = useState<ItemInfo | null>(null);
  const { busy, message, setMessage, act } = useAction();
  const { kind, id } = page;
  useEffect(() => {
    let here = true;
    void call(() => getItemInfo(kind, id)).then((r) => {
      if (!here) return;
      if (r.ok) setInfo(r.info);
      else setMessage({ text: r.error, error: true });
    });
    return () => {
      here = false;
    };
  }, [kind, id, setMessage]);
  const what = kind === "lesson" ? "השיעור" : "המאמר";
  async function hide() {
    const r = await act(() => setPublic(kind, id, false, info!.publicity!.revision), () => null);
    if (!r) return;
    notify({ text: `${what} "${name}" הוסתר מהאתר.`, undo: () => undoLast(editKey(kind, id, "public"), r.revision) });
    onClose();
  }
  return (
    <Modal title={`להוריד את ${what} מהאתר?`} onClose={onClose}>
      <div className="space-y-4 px-5 pb-5 leading-7">
        <p className="font-bold">{name}</p>
        {info?.publicity ? (
          <>
            <ul className="list-disc space-y-1 ps-5">
              {info.publicity.consequences.map((c) => (
                <li key={c}>{c}</li>
              ))}
              <li>התוכן נשמר, רק אצלך הוא ימשיך להופיע, ואפשר לפרסם אותו שוב.</li>
            </ul>
            <div className="flex flex-wrap gap-2">
              <ManageButton look="solid" disabled={busy} onClick={hide}>
                {busy ? "שומר..." : `הסתרת ${what}`}
              </ManageButton>
              <ManageButton data-autofocus onClick={onClose}>
                לא עכשיו
              </ManageButton>
            </div>
          </>
        ) : (
          !message && <p role="status">טוען...</p>
        )}
        <StatusLine message={message} />
      </div>
    </Modal>
  );
}
