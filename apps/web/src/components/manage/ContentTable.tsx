"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { setPublicMany } from "@/lib/edits/actions";
import type { ContentRow } from "@/lib/edits/info";
import { KIND_LABELS, type EditKind } from "@/lib/edits/keys";
import { ItemDialog } from "./ItemDialog";
import { iconButtonClass, ManageButton, manageField, StatusLine, useAction } from "./ui";

const PAGE = 50;
const STATES = { all: "הכול", public: "ציבורי", hidden: "לא ציבורי", unwritten: "עוד לא נכתב" } as const;
type State = keyof typeof STATES;
const keyOf = (r: ContentRow) => `${r.kind}:${r.id}`;
const stateOf = (r: ContentRow) => (!r.written ? "עוד לא נכתב" : !r.public ? "לא ציבורי" : r.hiddenAbove ? "מוסתר עם המסלול" : "ציבורי");

/** Everything that can be published, with search, filters and publishing of several at once. */
export function ContentTable({ rows }: { rows: ContentRow[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<EditKind | "all">("track");
  const [state, setState] = useState<State>("all");
  const [count, setCount] = useState(PAGE);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [asking, setAsking] = useState<boolean | null>(null);
  // held here and not in the row: a row leaves the filter once it is published or hidden
  const [open, setOpen] = useState<ContentRow | null>(null);
  const { busy, message, setMessage, act } = useAction();

  const found = useMemo(() => {
    const words = query.trim().toLowerCase();
    return rows.filter(
      (r) =>
        // a search looks everywhere
        (kind === "all" || words ? true : r.kind === kind) &&
        (state === "all" || (state === "unwritten" ? !r.written : r.written && (state === "public") === (r.public && !r.hiddenAbove))) &&
        `${r.title} ${r.context} ${r.id}`.toLowerCase().includes(words),
    );
  }, [rows, query, kind, state]);
  const shown = found.slice(0, count);
  const picked = rows.filter((r) => chosen.has(keyOf(r)));
  const change = (run: () => void) => {
    run();
    setCount(PAGE);
    setChosen(new Set());
    setAsking(null);
    setMessage(null);
  };

  async function publish(on: boolean) {
    const done = await act(() => setPublicMany(picked.map(({ kind: k, id }) => ({ kind: k, id })), on), (r) => ({ text: `${r.done === 1 ? "פריט אחד" : `${r.done} פריטים`} ${on ? "פורסמו" : "הוסתרו"}.` }));
    setAsking(null);
    if (done) setChosen(new Set());
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
        <input type="search" aria-label="חיפוש בתוכן" placeholder="חיפוש בכל התוכן" value={query} onChange={(e) => change(() => setQuery(e.target.value))} className={manageField} />
        <select aria-label="סוג" value={kind} onChange={(e) => change(() => setKind(e.target.value as EditKind | "all"))} className={manageField}>
          <option value="track">מסלולי לימוד</option>
          <option value="lesson">שיעורים</option>
          <option value="article">מאמרים</option>
          <option value="course">קורסים</option>
          <option value="sim">סימולטורים</option>
          <option value="all">כל הסוגים</option>
        </select>
        <select aria-label="מצב" value={state} onChange={(e) => change(() => setState(e.target.value as State))} className={manageField}>
          {Object.entries(STATES).map(([k, name]) => (
            <option key={k} value={k}>
              {name}
            </option>
          ))}
        </select>
      </div>
      <div className="sticky top-16 z-10 -mx-2 flex min-h-11 flex-wrap items-center gap-2 rounded-xl bg-slate-50 px-2 py-1 dark:bg-slate-950">
        <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            className="size-5"
            checked={shown.length > 0 && shown.every((r) => chosen.has(keyOf(r)))}
            onChange={(e) => {
              setChosen(new Set(e.target.checked ? shown.map(keyOf) : []));
              setAsking(null);
            }}
          />
          בחירת כל מה שמוצג
        </label>
        {picked.length > 0 && asking === null && (
          <>
            <ManageButton onClick={() => setAsking(true)}>פרסום ({picked.length})</ManageButton>
            <ManageButton onClick={() => setAsking(false)}>הסתרה ({picked.length})</ManageButton>
          </>
        )}
        <span role="status" className="ms-auto text-sm text-slate-600 dark:text-slate-400">
          {found.length} פריטים
        </span>
      </div>
      {asking !== null && (
        <div role="alert" className="space-y-3 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-300 dark:bg-amber-950 dark:ring-amber-700">
          <p className="font-bold">{asking ? "לפרסם לכל המבקרים?" : "להסתיר מהמבקרים?"}</p>
          <p className="text-sm leading-6">
            {picked
              .slice(0, 8)
              .map((r) => r.title)
              .join(", ")}
            {picked.length > 8 && ` ועוד ${picked.length - 8}`}
          </p>
          {picked.some((r) => r.id.split("/")[0] === "high-voltage") && asking && <p className="text-sm font-semibold">מתח גבוה: לפני הפרסום צריך שמהנדס או חשמלאי עם רישיון למתח גבוה יקרא את התוכן.</p>}
          <p className="text-sm">קורס ומסלול שמציגים אותו תוכן משתנים יחד.</p>
          <div className="flex flex-wrap gap-2">
            <ManageButton look="solid" disabled={busy} onClick={() => publish(asking)}>
              {asking ? "כן, לפרסם" : "כן, להסתיר"}
            </ManageButton>
            <ManageButton onClick={() => setAsking(null)}>לא עכשיו</ManageButton>
          </div>
        </div>
      )}
      <StatusLine message={message} />
      <ul className="divide-y divide-slate-200 rounded-2xl bg-white ring-1 ring-slate-200 dark:divide-slate-700 dark:bg-slate-900 dark:ring-slate-700">
        {shown.map((r) => (
          <li key={keyOf(r)} className="flex items-center gap-2 px-3 py-1.5">
            <label className="flex size-11 shrink-0 items-center justify-center">
              <input
                type="checkbox"
                className="size-5"
                aria-label={`בחירה: ${r.title}`}
                checked={chosen.has(keyOf(r))}
                onChange={(e) => {
                  const next = new Set(chosen);
                  if (e.target.checked) next.add(keyOf(r));
                  else next.delete(keyOf(r));
                  setChosen(next);
                  setAsking(null);
                }}
              />
            </label>
            <div className="min-w-0 flex-1">
              <Link href={r.href} className="font-semibold underline-offset-4 hover:underline">
                {r.title}
              </Link>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {KIND_LABELS[r.kind]}
                {r.context && ` · ${r.context}`} · <b>{stateOf(r)}</b>
              </p>
            </div>
            <button type="button" className={iconButtonClass} aria-label={`עריכה: ${r.title}`} onClick={() => setOpen(r)}>
              <Pencil className="size-4" aria-hidden />
            </button>
          </li>
        ))}
        {found.length === 0 && <li className="p-6 text-center">לא נמצא תוכן כזה.</li>}
      </ul>
      {found.length > count && <ManageButton onClick={() => setCount(count + PAGE)}>עוד {Math.min(PAGE, found.length - count)}</ManageButton>}
      {open && createPortal(<ItemDialog kind={open.kind} id={open.id} title={open.title} onClose={() => setOpen(null)} />, document.body)}
    </div>
  );
}
