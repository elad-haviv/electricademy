import type { ReactNode } from "react";
import { SectionHeading } from "@electricademy/ui";
import { When } from "@/components/community/When";
import { AfterDecision, Decide } from "@/components/feedback/Decide";
import { PersonName } from "@/components/profile/PersonName";
import { adminMetadata, managersOnly } from "@/lib/adminPage";
import { FEEDBACK_KINDS, FEEDBACK_STATUS, hrefToWords, REJECT_REASONS } from "@/lib/feedback/labels";
import { listFeedback, type ManagedFeedback } from "@/lib/feedback/store";
import { getSignedInUser } from "@/lib/session";
import { XP_KINDS } from "@/lib/xp";

export const dynamic = "force-dynamic";
export const generateMetadata = adminMetadata("דיווחים על טעויות");

export default async function FeedbackAdminPage() {
  await managersOnly();
  const [{ open, toFix, done }, me] = await Promise.all([listFeedback(), getSignedInUser()]);
  return (
    <div className="space-y-10">
      <SectionHeading level={1} title="דיווחים על טעויות" subtitle={`מה שמשתמשים מצאו בתוכן האתר. על דיווח שמתקבל המדווח מקבל ${XP_KINDS.feedback} XP והתראה. אפשר לבטל כל החלטה.`} />
      <Group id="open" title="מחכים להחלטה" rows={open} none="אין דיווחים שמחכים להחלטה.">
        {(f) => <Decide id={f.id} own={f.reporter.id === me?.id} />}
      </Group>
      <Group id="to-fix" title="התקבלו, ועוד לא תוקנו" rows={toFix} none="אין תיקונים שמחכים.">
        {(f) => <AfterDecision id={f.id} accepted fixed={false} />}
      </Group>
      {done.length > 0 && (
        <Group id="done" title="טופלו" rows={done} none="" counted={false}>
          {(f) => <AfterDecision id={f.id} accepted={f.status === "accepted"} fixed={f.fixedAt !== null} />}
        </Group>
      )}
    </div>
  );
}

function Group({ id, title, rows, none, counted = true, children }: { id: string; title: string; rows: ManagedFeedback[]; none: string; counted?: boolean; children: (f: ManagedFeedback) => ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-3 text-xl font-bold">
        {title} {counted && rows.length > 0 && `(${rows.length})`}
      </h2>
      {rows.length === 0 && <p>{none}</p>}
      <ul className="space-y-3">
        {rows.map((f) => (
          <li key={f.id} className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h3 className="font-bold">
                {/* an ordinary link: the router does not scroll to the words */}
                <a href={hrefToWords(f.href, f.excerpt)} target="_blank" rel="noopener" className="underline underline-offset-4">
                  {f.title}
                  <span className="sr-only"> (נפתח בכרטיסייה חדשה)</span>
                </a>
              </h3>
              {f.place && <span className="text-sm text-slate-600 dark:text-slate-400">{f.place}</span>}
              {f.kind && (
                <span className={f.kind === "danger" ? "rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-800 dark:bg-rose-950 dark:text-rose-200" : "rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-bold text-violet-900 dark:bg-violet-950 dark:text-violet-200"}>
                  {FEEDBACK_KINDS[f.kind]}
                </span>
              )}
            </div>
            {f.excerpt && (
              <blockquote className="line-clamp-4 border-s-4 border-slate-300 ps-3 wrap-anywhere whitespace-pre-line text-slate-700 dark:border-slate-600 dark:text-slate-300" dir="auto">
                {f.excerpt}
              </blockquote>
            )}
            <p className="wrap-anywhere whitespace-pre-wrap" dir="auto">
              {f.note}
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              <PersonName person={f.reporter} />, <When date={f.at} />
            </p>
            {f.status !== "open" && (
              <p className="text-sm">
                <b>{FEEDBACK_STATUS[f.status]}</b>
                {f.reason && `: ${REJECT_REASONS[f.reason]}`}
                {f.fixedAt && ", ותוקן"}
                {f.answer && (
                  <span className="block whitespace-pre-wrap">
                    מה שנכתב למדווח: {f.answer}
                  </span>
                )}
              </p>
            )}
            {children(f)}
          </li>
        ))}
      </ul>
    </section>
  );
}
