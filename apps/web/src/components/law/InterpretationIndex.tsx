"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, Search } from "lucide-react";
import { cn } from "@electricademy/ui";
import { asideColumn, asideGrid, besideAside } from "@/components/reading/columns";
import { Contents } from "@/components/reading/Contents";

export interface InterpretationIndexGroup {
  id: string;
  title: string;
  description: string;
  items: { id: string; number: string; date: string | null; title: string; summary: string | null; regulations: string[] }[];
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
      .map((g) => ({ ...g, items: needle ? g.items.filter((i) => norm(`${i.title} ${i.summary ?? ""} ${i.number} ${i.regulations.join(" ")}`).includes(needle)) : g.items }))
      .filter((g) => g.items.length > 0);
  }, [groups, q, cat]);
  const count = filtered.reduce((n, g) => n + g.items.length, 0);
  // the topics beside the list follow the search
  const headings = useMemo(() => filtered.map((g) => ({ id: `icat-${g.id}`, text: `${g.title} (${g.items.length})`, plain: true })), [filtered]);

  return (
    <div className={asideGrid}>
      <div data-reading-aside className={asideColumn}>
        {headings.length > 0 && <Contents title="הנושאים" headings={headings} />}
      </div>
      <div className={cn(besideAside, "space-y-8")}>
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
          {/* Where there is no room for the topics beside the list. A choice made there still shows once the window is wider. */}
          <label className={cn("block max-w-xl text-sm font-bold", !cat && "lg:hidden")}>
            נושא
            <select
              value={cat ?? ""}
              onChange={(e) => setCat(e.target.value || null)}
              className="mt-1 h-12 w-full rounded-xl border border-control bg-white px-3 text-base font-normal dark:border-control-dark dark:bg-slate-900"
            >
              <option value="">כל הנושאים</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title} ({g.items.length})
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="text-sm text-slate-500 dark:text-slate-400" aria-live="polite">
          {count === 0 ? "לא נמצאו פירושים מתאימים." : count === 1 ? "פירוש אחד." : `${count} פירושים.`}
        </p>
        {filtered.map((g) => (
          <section key={g.id} aria-labelledby={`icat-${g.id}`}>
            <h2 id={`icat-${g.id}`} className="scroll-mt-24 text-xl font-black">
              {g.title}
            </h2>
            <p className="mt-1 mb-4 text-sm text-slate-600 dark:text-slate-400">{g.description}</p>
            <ul className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
              {g.items.map((i) => (
                <li key={i.id}>
                  <Link
                    href={`/law/interpretations/${i.id}`}
                    className="group flex items-start gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  >
                    <span className="mt-0.5 shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600 tabular-nums dark:bg-slate-800 dark:text-slate-300" dir="ltr">
                      {i.number}
                    </span>
                    <span className="flex-1">
                      <span className="font-semibold leading-snug group-hover:text-amber-700 dark:group-hover:text-spark-300">{i.title}</span>
                      {i.summary && <span className="mt-1 block text-sm text-slate-600 dark:text-slate-400">{i.summary}</span>}
                      {i.date && <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">{i.date}</span>}
                    </span>
                    <ChevronLeft className="mt-1 size-4 shrink-0 text-amber-700 transition-transform group-hover:-translate-x-1 dark:text-spark-300" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
