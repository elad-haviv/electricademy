"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { AtSign, BookOpen, CheckCircle2, Flag, GraduationCap, MessageSquare, Newspaper, Quote, Scale, Shield } from "lucide-react";
import { cn } from "@electricademy/ui";
import { markNoticeRead } from "@/lib/community/actions";
import { because, LOG_KINDS, type LogKind } from "@/lib/community/labels";
import type { Notice } from "@/lib/community/store";
import { REJECT_REASONS } from "@/lib/feedback/labels";
import { XP_KINDS } from "@/lib/xp";
import { refreshBell } from "./events";
import { When } from "./When";

const ICONS = { mention: AtSign, reply: Quote, thread: MessageSquare, "new-thread": MessageSquare, accepted: CheckCircle2, decision: Shield, appeal: Scale, "report-handled": Flag, "report-kept": Flag, "feedback-accepted": CheckCircle2, "feedback-rejected": Flag, "feedback-undone": Flag, "new-course": GraduationCap, "course-update": BookOpen, "new-article": Newspaper };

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
    case "feedback-accepted":
      return (
        <>
          הדיווח שלך על <bdi className="font-bold">{n.feedback?.title}</bdi> התקבל. קיבלת <bdi>{XP_KINDS.feedback} XP</bdi>. תודה!
        </>
      );
    case "feedback-rejected":
      return (
        <>
          בדקנו את הדיווח שלך על <bdi className="font-bold">{n.feedback?.title}</bdi>, והוא לא התקבל.
        </>
      );
    case "feedback-undone":
      return (
        <>
          ההחלטה על הדיווח שלך על <bdi className="font-bold">{n.feedback?.title}</bdi> בוטלה, ו־<bdi>{XP_KINDS.feedback} XP</bdi> ירדו. אנחנו בודקים אותו שוב.
        </>
      );
    case "new-course":
    case "course-update":
    case "new-article":
      return (
        <>
          {n.news?.lead} {n.news?.name && <bdi className="font-bold">{n.news.name}</bdi>}
        </>
      );
  }
}

/** One notification, in the bell's panel and on the page of all of them. The whole row is the link. */
export function NoticeItem({ n, onPick }: { n: Notice; onPick?: () => void }) {
  function pick() {
    onPick?.();
    // a visit to a discussion marks what is about it; the rest is read by being opened
    if (n.unread && !n.href.startsWith("/community/")) void markNoticeRead(n.id).then(refreshBell).catch(() => {});
  }
  const Icon = ICONS[n.kind] ?? MessageSquare;
  return (
    <li className={cn("relative flex gap-3 px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50", n.unread && "bg-brand-50 dark:bg-brand-950/50")}>
      <Icon className="mt-1 size-5 shrink-0 text-slate-600 dark:text-slate-400" aria-hidden />
      <div className="min-w-0 flex-1">
        <p>
          <Link href={n.href} onClick={pick} className="after:absolute after:inset-0">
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
        {n.feedback?.reason && n.feedback.reason !== "other" && <p className="text-sm">הסיבה: {REJECT_REASONS[n.feedback.reason]}</p>}
        {n.feedback?.answer && <p className="text-sm whitespace-pre-wrap">{n.feedback.answer}</p>}
        <When date={n.at} className="text-[13px] text-slate-600 dark:text-slate-400" />
      </div>
      {n.unread && <span aria-hidden className="mt-2 size-2.5 shrink-0 rounded-full bg-brand-600 dark:bg-brand-300" />}
    </li>
  );
}
