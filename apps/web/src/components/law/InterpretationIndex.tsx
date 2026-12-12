"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, Search } from "lucide-react";

export interface InterpretationIndexGroup {
  id: string;
  title: string;
  description: string;
  items: { id: string; number: string; date: string; title: string; summary: string; regulations: string[] }[];
}

/** Hebrew-insensitive-ish search: ignores geresh/gershayim and hyphen variants. */
const norm = (s: string) => s.replace(/[׳״'"־-]/g, "").replace(/\s+/g, " ").toLowerCase();

export function InterpretationIndex({ groups }: { groups: InterpretationIndexGroup[] }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const filtered = useMemo(() => {
    const needle = norm(q.trim());
    return groups
      .filter((g) => !cat || g.id === cat)
      .map((g) => ({ ...g, items: needle ? g.items.filter((i) => norm(`${i.title} ${i.summary} ${i.number} ${i.regulations.join(" ")}`).includes(needle)) : g.items }))
      .filter((g) => g.items.length > 0);
  }, [groups, q, cat]);
  const count = filtered.reduce((n, g) => n + g.items.length, 0);
  const chip = (active: boolean) =>
    `rounded-full border px-3 py-1.5 text-sm font-bold transition-colors ${
      active
        ? "border-slate-900 bg-slate-900 text-white dark:border-spark-400 dark:bg-spark-400 dark:text-slate-950"
        : "border-slate-300 bg-white text-slate-700 hover:border-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-spark-400"
    }`;

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <label className="relative block max-w-xl">
          <span className="sr-only">חיפוש בפירושים</span>
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="חיפוש לפי נושא, מספר פירוש או תקנה: לולאת תקלה, לוח מתכתי…"
            className="w-full rounded-xl border border-control bg-white py-3 ps-10 pe-4 text-sm shadow-xs focus:border-brand-600 focus:outline-2 focus:outline-brand-600 dark:border-control-dark dark:bg-slate-900 dark:focus:outline-brand-300"
          />
        </label>
        <div role="group" aria-label="סינון לפי קטגוריה" className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={cat === null} onClick={() => setCat(null)} className={chip(cat === null)}>
            הכול
          </button>
          {groups.map((g) => (
            <button key={g.id} type="button" aria-pressed={cat === g.id} onClick={() => setCat(cat === g.id ? null : g.id)} className={chip(cat === g.id)}>
              {g.title} <span className="opacity-70">({g.items.length})</span>
            </button>
          ))}
        </div>
      </div>
      <p className="text-sm text-slate-500 dark:text-slate-400" aria-live="polite">
        {count === 0 ? "לא נמצאו פירושים מתאימים." : count === 1 ? "פירוש אחד." : `${count} פירושים.`}
      </p>
      {filtered.map((g) => (
        <section key={g.id} aria-labelledby={`icat-${g.id}`}>
          <h2 id={`icat-${g.id}`} className="text-xl font-black">
            {g.title}
          </h2>
          <p className="mt-1 mb-4 text-sm text-slate-600 dark:text-slate-400">{g.description}</p>
          <ul className="grid gap-3 md:grid-cols-2">
            {g.items.map((i) => (
              <li key={i.id}>
                <Link
                  href={`/law/interpretations/${i.id}`}
                  className="group flex h-full flex-col rounded-2xl border-2 border-slate-200/90 bg-white p-5 transition-all hover:border-slate-900 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-spark-400"
                >
                  <span className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 dark:bg-slate-800">פירוש {i.number}</span>
                    <span>{i.date}</span>
                  </span>
                  <span className="mt-2 font-bold leading-snug group-hover:text-amber-700 dark:group-hover:text-spark-300">{i.title}</span>
                  <span className="mt-2 flex-1 text-sm text-slate-600 dark:text-slate-400">{i.summary}</span>
                  {i.regulations.length > 0 && <span className="mt-3 text-xs text-slate-500 dark:text-slate-400">{i.regulations.join(" · ")}</span>}
                  <span className="mt-3 flex items-center gap-1 text-xs font-extrabold text-amber-700 dark:text-spark-300">
                    לפירוש המלא
                    <ChevronLeft className="size-4 transition-transform group-hover:-translate-x-1" aria-hidden />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
