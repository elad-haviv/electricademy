"use client";

import { useState } from "react";
import { Settings2 } from "lucide-react";
import { setNews } from "@/lib/community/actions";
import { NEWS_KINDS, NEWS_LABELS, type NewsKind } from "@/lib/news";
import { ErrorLine } from "./parts";
import { useAct } from "./useAct";

/** Which news of the site's content this person wants. What happens in their own discussions is not a choice here. */
export function NewsSettings({ muted }: { muted: string[] }) {
  const { busy, error, act } = useAct();
  const [off, setOff] = useState(muted);
  async function choose(k: NewsKind, on: boolean) {
    const before = off;
    setOff(on ? off.filter((x) => x !== k) : [...off, k]);
    if (!(await act(() => setNews(k, on)))) setOff(before);
  }
  return (
    <details className="text-sm">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 font-semibold underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">
        <Settings2 className="size-4" aria-hidden />
        אילו התראות לקבל
      </summary>
      <fieldset className="rounded-2xl bg-white px-4 py-2 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
        <legend className="sr-only">התראות על תוכן חדש</legend>
        {NEWS_KINDS.map((k) => (
          <label key={k} className="flex min-h-11 cursor-pointer items-center gap-3">
            <input type="checkbox" checked={!off.includes(k)} disabled={busy} onChange={(e) => void choose(k, e.target.checked)} className="size-5 shrink-0 accent-brand-700" />
            {NEWS_LABELS[k]}
          </label>
        ))}
        <p className="py-2 text-slate-600 dark:text-slate-400">התראות על תגובות מפסיקים בדיון עצמו, ב&quot;הפסקת המעקב&quot;.</p>
        <ErrorLine error={error} />
      </fieldset>
    </details>
  );
}
