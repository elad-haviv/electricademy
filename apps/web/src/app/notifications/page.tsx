import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AtSign, CheckCircle2, Flag, MessageSquare, Quote, Scale, Shield } from "lucide-react";
import { cn } from "@electricademy/ui";
import { ReadAll } from "@/components/community/ReadAll";
import { sheet } from "@/components/community/styles";
import { SuspendedNote } from "@/components/community/SuspendedNote";
import { When } from "@/components/community/When";
import { because, LOG_KINDS, type LogKind } from "@/lib/community/labels";
import { getReader, listNotices, type Notice } from "@/lib/community/store";
import { getSessionUser } from "@/lib/session";

// Reads the database / session on every request.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "התראות", robots: { index: false } };

const ICONS = { mention: AtSign, reply: Quote, thread: MessageSquare, "new-thread": MessageSquare, accepted: CheckCircle2, decision: Shield, appeal: Scale, "report-handled": Flag, "report-kept": Flag };

const DECISIONS: Partial<Record<LogKind, string>> = {
  edit: "מנהל האתר ערך הודעה שלך",
  hide: "מנהל האתר הסתיר הודעה שלך",
  unhide: "הודעה שלך חזרה לאתר",
  restore: "הנוסח המקורי של הודעה שלך חזר",
  retitle: "מנהל האתר שינה את הכותרת של דיון שלך",
  retag: "מנהל האתר העביר דיון שלך לנושא אחר",
  lock: "מנהל האתר נעל דיון שלך",
  unlock: "דיון שלך פתוח שוב לתגובות",
  warn: "מנהל האתר הוסיף אזהרת בטיחות מעל הודעה שלך",
  unwarn: "אזהרת הבטיחות מעל הודעה שלך הוסרה",
  suspend: "הכתיבה שלך בקהילה הושעתה",
  unsuspend: "אפשר שוב לכתוב בקהילה",
  "clear-profile": "מנהל האתר מחק את התמונה ואת הטקסט מהפרופיל שלך",
};

function words(n: Notice): ReactNode {
  const who = <bdi className="font-bold">{n.actor ?? "מישהו"}</bdi>;
  switch (n.kind) {
    case "mention":
      return <>{who} תייג/ה אותך</>;
    case "reply":
      return <>{who} ציטט/ה אותך</>;
    case "thread":
      return n.count > 1 ? <>{n.count} תגובות חדשות</> : <>{who} הגיב/ה</>;
    case "new-thread":
      return <>{who} פתח/ה דיון חדש</>;
    case "accepted":
      return <>התשובה שלך סומנה כתשובה שעזרה</>;
    case "decision":
      return <b>{(n.decision && DECISIONS[n.decision.kind]) ?? "עדכון ממנהל האתר"}</b>;
    case "appeal":
      return <b>{n.decision?.accepted ? "הערעור שלך התקבל" : "הערעור שלך נדחה"}</b>;
    case "report-handled":
      return <>בדקנו את הדיווח שלך וטיפלנו בהודעה. תודה.</>;
    case "report-kept":
      return <>בדקנו את הדיווח שלך והחלטנו להשאיר את ההודעה.</>;
  }
}

export default async function NotificationsPage() {
  if (!(await getSessionUser())) redirect("/login?callbackUrl=/notifications");
  const reader = await getReader();
  const notices = reader ? await listNotices(reader.id) : [];
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold lg:text-3xl">התראות</h1>
        {notices.some((n) => n.unread) && <ReadAll />}
      </div>
      {reader?.suspended && <SuspendedNote reader={reader} />}
      {notices.length === 0 ? (
        <div className={cn(sheet, "p-8 text-center")}>
          <p className="font-bold">אין התראות</p>
          <p className="mt-1 text-slate-700 dark:text-slate-300">כאן יופיעו תגובות בדיונים שלכם, תיוגים, ציטוטים והודעות ממנהל האתר.</p>
        </div>
      ) : (
        <ul className={cn(sheet, "divide-y divide-slate-200 overflow-hidden dark:divide-slate-800")}>
          {notices.map((n) => {
            const Icon = ICONS[n.kind] ?? MessageSquare;
            return (
              <li key={n.id} className={cn("relative flex gap-3 px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50", n.unread && "bg-brand-50 dark:bg-brand-950/50")}>
                <Icon className="mt-1 size-5 shrink-0 text-slate-600 dark:text-slate-400" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p>
                    <Link href={n.href} className="after:absolute after:inset-0">
                      {n.unread && <span className="sr-only">חדש: </span>}
                      {words(n)}
                      {n.title && (
                        <>
                          {" "}
                          בדיון <bdi className="font-bold">{n.title}</bdi>
                        </>
                      )}
                    </Link>
                  </p>
                  {n.excerpt && (
                    <p className="line-clamp-2 text-sm text-slate-700 dark:text-slate-300" dir="auto">
                      {n.excerpt}
                    </p>
                  )}
                  {n.kind === "decision" && n.decision?.reason && <p className="text-sm">{because(n.decision.reason)}</p>}
                  {n.kind === "decision" && n.decision?.note && <p className="text-sm whitespace-pre-wrap">{n.decision.note}</p>}
                  {n.kind === "appeal" && n.decision && (
                    <p className="text-sm">
                      {LOG_KINDS[n.decision.kind]}
                      {n.decision.answer && `: ${n.decision.answer}`}
                    </p>
                  )}
                  <When date={n.at} className="text-[13px] text-slate-600 dark:text-slate-400" />
                </div>
                {n.unread && <span aria-hidden className="mt-2 size-2.5 shrink-0 rounded-full bg-brand-600 dark:bg-brand-300" />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
