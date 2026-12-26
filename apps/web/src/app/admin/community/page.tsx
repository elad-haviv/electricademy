import Link from "next/link";
import { Badge, SectionHeading } from "@electricademy/ui";
import { AnswerAppeal, EndSuspension } from "@/components/community/Decision";
import { QueueTools } from "@/components/community/QueueCard";
import { When } from "@/components/community/When";
import { adminMetadata, managersOnly } from "@/lib/adminPage";
import { docText } from "@/lib/community/doc";
import { isOpenEnded, LOG_KINDS, messageHref, REASONS, REPORT_REASONS, shortDate } from "@/lib/community/labels";
import { COMMUNITY_TAGS } from "@/lib/labels";
import { listLog, listReports, listSuspended, type LogEntry } from "@/lib/community/store";

export const dynamic = "force-dynamic";
export const generateMetadata = adminMetadata("ניהול הקהילה");

const card = "space-y-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700";
const link = "font-bold underline underline-offset-4";

function Where({ e }: { e: LogEntry }) {
  return e.threadId ? (
    <Link href={messageHref(e.threadId, e.postId)} className={link}>
      {e.title}
    </Link>
  ) : null;
}

export default async function CommunityAdminPage() {
  await managersOnly();
  const [reports, appeals, suspended, log] = await Promise.all([listReports(), listLog({ appeals: true }), listSuspended(), listLog()]);
  return (
    <div className="space-y-10">
      <SectionHeading level={1} title="ניהול הקהילה" subtitle="דיווחים, ערעורים, השעיות וכל מה שנעשה. עורכים, מסתירים, נועצים ונועלים בדיון עצמו, בשורת הניהול הסגולה מתחת לכל הודעה." />

      <section aria-labelledby="reports">
        <h2 id="reports" className="mb-3 text-xl font-bold">
          דיווחים {reports.length > 0 && `(${reports.length})`}
        </h2>
        {reports.length === 0 && <p>אין דיווחים פתוחים.</p>}
        <ul className="space-y-3">
          {reports.map((r) => (
            <li key={`${r.type}-${r.id}`} className={card}>
              <p className="flex flex-wrap items-center gap-2 text-sm">
                {[...new Set(r.reports.map((x) => x.reason))].map((x) => (
                  <span key={x} className={x === "danger" ? "rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-800 dark:bg-rose-950 dark:text-rose-200" : "rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-bold text-violet-900 dark:bg-violet-950 dark:text-violet-200"}>
                    {REPORT_REASONS[x]}
                  </span>
                ))}
                {r.hidden && <Badge>כבר מוסתרת</Badge>}
                <span className="ms-auto text-slate-600 dark:text-slate-400">
                  {r.reports.length === 1 ? "דיווח אחד" : `${r.reports.length} דיווחים`}, <When date={r.reports[0]!.at} />
                </span>
              </p>
              <p>
                <bdi className="font-bold">{r.author.name}</bdi> בדיון{" "}
                <Link href={messageHref(r.threadId, r.type === "post" ? r.id : null)} className={link}>
                  {r.title}
                </Link>
              </p>
              <blockquote className="line-clamp-6 border-s-4 border-slate-300 ps-3 whitespace-pre-wrap dark:border-slate-600" dir="auto">
                {r.text || "ההודעה נמחקה על ידי הכותב."}
              </blockquote>
              {r.reported !== null && r.reported !== r.text && (
                <details className="text-sm">
                  <summary className="min-h-8 cursor-pointer font-bold">הכותב שינה את ההודעה אחרי הדיווח. הנוסח שדווח:</summary>
                  <p className="mt-1 whitespace-pre-wrap" dir="auto">
                    {r.reported}
                  </p>
                </details>
              )}
              {r.reports.filter((x) => x.detail).map((x, i) => (
                <p key={i} className="text-sm">
                  <b>פירוט מהמדווח:</b> {x.detail}
                </p>
              ))}
              {r.earlier > 0 && <p className="text-sm font-semibold">{r.earlier === 1 ? "כבר הייתה החלטה אחת לגבי הכותב הזה." : `כבר היו ${r.earlier} החלטות לגבי הכותב הזה.`}</p>}
              <QueueTools target={{ type: r.type, id: r.id }} hidden={r.hidden || !r.text} author={r.author} />
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="appeals">
        <h2 id="appeals" className="mb-3 text-xl font-bold">
          ערעורים {appeals.length > 0 && `(${appeals.length})`}
        </h2>
        {appeals.length === 0 && <p>אין ערעורים פתוחים.</p>}
        <ul className="space-y-3">
          {appeals.map((e) => (
            <li key={e.id} className={card}>
              <p>
                <bdi className="font-bold">{e.subject?.name}</bdi> מערער/ת על {LOG_KINDS[e.kind]}
                {e.decision.reason && `, שהסיבה שלה הייתה "${REASONS[e.decision.reason]}"`}. <Where e={e} />
              </p>
              <blockquote className="border-s-4 border-slate-300 ps-3 whitespace-pre-wrap dark:border-slate-600" dir="auto">
                {e.decision.appeal!.text}
              </blockquote>
              {e.decision.note && (
                <p className="text-sm">
                  <b>ההסבר שנשלח לכותב:</b> {e.decision.note}
                </p>
              )}
              {e.kind !== "suspend" && e.text !== null && (
                <div className="text-sm">
                  <p className="font-bold">{e.kind === "hide" ? "ההודעה שהוסתרה:" : e.kind === "edit" ? "הנוסח אחרי העריכה:" : "ההודעה שפתחה את הדיון:"}</p>
                  <p className="line-clamp-6 whitespace-pre-wrap" dir="auto">
                    {e.text || "ההודעה נמחקה על ידי הכותב."}
                  </p>
                </div>
              )}
              {e.decision.original && (
                <details className="text-sm">
                  <summary className="min-h-8 cursor-pointer font-bold">הנוסח המקורי</summary>
                  <p className="mt-1 whitespace-pre-wrap" dir="auto">
                    {docText(e.decision.original)}
                  </p>
                </details>
              )}
              <AnswerAppeal logId={e.id} />
            </li>
          ))}
        </ul>
      </section>

      {suspended.length > 0 && (
        <section aria-labelledby="suspended">
          <h2 id="suspended" className="mb-3 text-xl font-bold">
            מושעים מכתיבה
          </h2>
          <ul className="space-y-3">
            {suspended.map((s) => (
              <li key={s.id} className={`${card} flex flex-wrap items-center justify-between gap-3 space-y-0!`}>
                <span>
                  <bdi className="font-bold">{s.name}</bdi>, {isOpenEnded(s.until) ? "עד להודעה חדשה" : `עד ${shortDate(s.until)}`}
                </span>
                <EndSuspension userId={s.id} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="log">
        <h2 id="log" className="mb-1 text-xl font-bold">
          יומן פעולות
        </h2>
        <p className="mb-3 text-sm">100 הפעולות האחרונות. רק מנהלים רואים את היומן, ואי אפשר למחוק ממנו שורות.</p>
        {log.length === 0 && <p>עוד לא נעשו פעולות ניהול.</p>}
        <ul className="divide-y divide-slate-200 rounded-2xl bg-white ring-1 ring-slate-200 empty:hidden dark:divide-slate-700 dark:bg-slate-900 dark:ring-slate-700">
          {log.map((e) => (
            <li key={e.id} className="p-3 text-sm">
              <p className="flex flex-wrap items-center gap-x-2">
                <b>{LOG_KINDS[e.kind] ?? e.kind}</b>
                {e.undone && <Badge>בוטל</Badge>}
                {e.subject && (
                  <span>
                    של <bdi>{e.subject.name}</bdi>
                  </span>
                )}
                <Where e={e} />
                <span className="ms-auto text-slate-600 dark:text-slate-400">
                  <bdi>{e.actor}</bdi>, <When date={e.at} />
                </span>
              </p>
              {e.change && (
                <p>
                  <bdi>{COMMUNITY_TAGS[e.change.from] ?? e.change.from}</bdi> ← <bdi>{COMMUNITY_TAGS[e.change.to] ?? e.change.to}</bdi>
                </p>
              )}
              {(e.decision.reason || e.decision.note) && (
                <p>
                  {e.decision.reason && `הסיבה: ${REASONS[e.decision.reason]}. `}
                  {e.decision.note}
                </p>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
