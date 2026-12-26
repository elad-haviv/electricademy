"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { LawSection } from "@electricademy/content";
import { cn } from "@electricademy/ui";
import { Modal } from "@/components/Modal";
import { findSections, openSection, placeOfQuote, takeQuote, type FoundSection, type QuoteAttrs } from "@/lib/edits/law";
import { call, ManageButton, manageField, StatusLine } from "./ui";

interface Open {
  doc: string;
  index: number;
  law: string;
  section: LawSection;
}

/** Chooses a regulation from the site's library, and which of its clauses to quote. */
export function QuotePicker({ laws, edit, onPick, onClose }: { laws: Record<string, string>; edit?: QuoteAttrs; onPick: (q: QuoteAttrs) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [doc, setDoc] = useState("");
  const [list, setList] = useState<{ found: FoundSection[]; more: boolean } | null>(null);
  const [open, setOpen] = useState<Open | null>(null);
  const [range, setRange] = useState<[number, number] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const asked = useRef(0);
  const looking = Boolean(query.trim() || doc);

  useEffect(() => {
    const mine = ++asked.current;
    if (!looking) return;
    const wait = setTimeout(async () => {
      const r = await call(() => findSections(query, doc));
      if (mine !== asked.current) return;
      if (r.ok) setList(r);
      setError(r.ok ? "" : r.error);
    }, 250);
    return () => clearTimeout(wait);
  }, [query, doc, looking]);

  async function show(d: string, index: number, chosen: [number, number] | null = null) {
    const r = await call(() => openSection(d, index));
    if (!r.ok) return setError(r.error);
    setError("");
    setRange(chosen);
    setOpen({ doc: d, index, law: r.law, section: r.section });
  }
  // the clauses of the quote that is being changed
  useEffect(() => {
    if (!edit) return;
    void (async () => {
      const r = await call(() => placeOfQuote(edit.doc, edit.quote, edit.reg));
      if (r.ok) await show(edit.doc, r.index, [r.from, r.to]);
      else setError(r.error);
    })();
    // once, for the quote it was opened with
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // what had the focus is gone when the step changes
  const place = useRef<HTMLDivElement>(null);
  const before = useRef(open);
  useEffect(() => {
    if (before.current !== open) place.current?.querySelector<HTMLElement>("[data-start]")?.focus();
    before.current = open;
  }, [open]);

  const clauses = open?.section.clauses ?? [];
  // the first tap chooses a clause, and the next one stretches the choice up to it
  function tap(i: number) {
    setError("");
    if (!range) return setRange([i, i]);
    const [a, b] = range;
    if (a === b && a === i) return setRange(null);
    if (i >= a && i <= b) return setRange([i, i]);
    const next: [number, number] = [Math.min(a, i), Math.max(b, i)];
    if (clauses.slice(next[0], next[1] + 1).some((c) => c.text === null)) return setError("בין הסעיפים יש טבלה, נוסחה או תמונה, ואותן אי אפשר לצטט.");
    setRange(next);
  }
  async function add() {
    if (!open || !range) return;
    setBusy(true);
    const r = await call(() => takeQuote(open.doc, open.index, range[0], range[1]));
    setBusy(false);
    if (r.ok) onPick(r.quote);
    else setError(r.error);
  }
  const count = range ? range[1] - range[0] + 1 : 0;

  return createPortal(
    <Modal title={edit ? "החלפת הסעיפים בציטוט" : "בחירת ציטוט מהתקנות"} size="lg" className="max-h-[92dvh]" onClose={onClose}>
      {open ? (
        <>
          <div ref={place} className="px-5 pb-3">
            <ManageButton look="quiet" className="px-0!" onClick={() => setOpen(null)}>
              חזרה לחיפוש
            </ManageButton>
            <p data-start tabIndex={-1} className="text-lg font-bold outline-none">
              {open.section.name}
              {open.section.title && `: ${open.section.title}`}
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-400">{open.law}</p>
          </div>
          <div role="group" aria-label="סעיפים לבחירה" className="min-h-0 space-y-1 overflow-y-auto border-t border-slate-200 px-5 py-3 dark:border-slate-700">
            {clauses.map((c, i) => {
              const on = Boolean(range && i >= range[0] && i <= range[1]);
              return c.text === null ? (
                <p key={i} className="rounded-xl bg-slate-100 px-3 py-2 text-sm dark:bg-slate-800">
                  כאן יש בתקנות טבלה, נוסחה או תמונה. אפשר לקרוא אותה בעמוד התקנות.
                </p>
              ) : (
                <button
                  key={i}
                  type="button"
                  aria-pressed={on}
                  onClick={() => tap(i)}
                  style={{ marginInlineStart: `${Math.min(c.depth, 4)}rem`, width: `calc(100% - ${Math.min(c.depth, 4)}rem)` }}
                  className={cn("block rounded-xl px-3 py-2 text-start leading-relaxed ring-1", on ? "bg-violet-100 ring-violet-600 dark:bg-violet-900 dark:ring-violet-300" : "ring-transparent hover:bg-violet-50 dark:hover:bg-violet-950")}
                >
                  {c.text}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 px-5 py-3 dark:border-slate-700">
            <StatusLine className="me-auto" message={error ? { text: error, error: true } : { text: count === 0 ? "לוחצים על סעיף, ואז על עוד אחד כדי להרחיב" : count === 1 ? "נבחר סעיף אחד" : `נבחרו ${count} סעיפים` }} />
            <ManageButton look="solid" disabled={!range || busy} onClick={add}>
              {edit ? "החלפת הציטוט" : "הוספת הציטוט"}
            </ManageButton>
          </div>
        </>
      ) : (
        <>
          <div ref={place} className="grid gap-3 px-5 pb-3 sm:grid-cols-2">
            <label className="block space-y-1 text-sm font-bold">
              חיפוש בתקנות או מספר תקנה
              <input data-autofocus data-start type="search" value={query} onChange={(e) => setQuery(e.target.value)} maxLength={200} className={manageField} />
            </label>
            <label className="block space-y-1 text-sm font-bold">
              באילו תקנות
              <select value={doc} onChange={(e) => setDoc(e.target.value)} className={manageField}>
                <option value="">כל התקנות</option>
                {Object.entries(laws).map(([slug, name]) => (
                  <option key={slug} value={slug}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="min-h-48 overflow-y-auto border-t border-slate-200 px-5 py-3 dark:border-slate-700">
            {error && <StatusLine message={{ text: error, error: true }} />}
            {!looking ? (
              <p className="text-sm">מחפשים מילים מהתקנה, או בוחרים תקנות ומדפדפים בהן.</p>
            ) : !list ? (
              <p role="status">מחפש...</p>
            ) : !list.found.length ? (
              <p role="status">לא נמצאה תקנה כזאת. אפשר לנסות פחות מילים.</p>
            ) : (
              <ul className="space-y-1">
                {list.found.map((f) => (
                  <li key={`${f.doc}-${f.index}`}>
                    <button type="button" onClick={() => show(f.doc, f.index)} className="block w-full rounded-xl px-3 py-2 text-start hover:bg-violet-50 dark:hover:bg-violet-950">
                      <span className="block font-bold">
                        {f.name}
                        {f.title && `: ${f.title}`}
                      </span>
                      {!doc && <span className="block text-xs text-slate-600 dark:text-slate-400">{f.law}</span>}
                      <span className="block text-sm">{f.excerpt}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {looking && list?.more && <p className="mt-2 text-sm font-semibold">יש עוד תוצאות. עוד מילה תצמצם אותן.</p>}
          </div>
        </>
      )}
    </Modal>,
    document.body,
  );
}
