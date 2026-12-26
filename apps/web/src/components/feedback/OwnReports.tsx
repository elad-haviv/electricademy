import { cn } from "@electricademy/ui";
import { sheet } from "@/components/community/styles";
import { When } from "@/components/community/When";
import { FEEDBACK_STATUS, REJECT_REASONS } from "@/lib/feedback/labels";
import type { FeedbackRow } from "@/lib/feedback/store";

/** What the member reported, and what became of it. */
export function OwnReports({ reports }: { reports: FeedbackRow[] }) {
  return (
    <section aria-labelledby="my-reports" className="pt-6">
      <h2 id="my-reports" className="mb-3 text-xl font-extrabold">
        הטעויות שדיווחתם עליהן
      </h2>
      <ul className={cn(sheet, "divide-y divide-slate-200 overflow-hidden dark:divide-slate-800")}>
        {reports.map((r) => (
          <li key={r.id} className="space-y-1 px-4 py-3.5">
            <p className="flex flex-wrap items-baseline justify-between gap-x-3">
              <a href={r.href} className="font-bold hover:underline">
                {r.title}
              </a>
              <span className={cn("text-sm font-bold", r.status === "accepted" ? "text-emerald-800 dark:text-emerald-300" : "text-slate-700 dark:text-slate-300")}>
                {FEEDBACK_STATUS[r.status]}
                {r.fixedAt && ", ותוקן"}
              </span>
            </p>
            <p className="line-clamp-3 wrap-anywhere whitespace-pre-wrap" dir="auto">
              {r.note}
            </p>
            {r.reason && r.reason !== "other" && <p className="text-sm">הסיבה: {REJECT_REASONS[r.reason]}</p>}
            {r.answer && <p className="text-sm whitespace-pre-wrap">התשובה שלנו: {r.answer}</p>}
            <When date={r.at} className="text-[13px] text-slate-600 dark:text-slate-400" />
          </li>
        ))}
      </ul>
    </section>
  );
}
