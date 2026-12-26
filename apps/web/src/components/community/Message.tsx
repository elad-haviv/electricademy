import { CheckCircle2, EyeOff, Pencil, TriangleAlert } from "lucide-react";
import { cn } from "@electricademy/ui";
import { because, messageHref, shortDate } from "@/lib/community/labels";
import type { DecisionView, MessageView, Reader, ThreadView } from "@/lib/community/store";
import { Avatar, ManagerBadge } from "./Avatar";
import { AppealForm, OriginalTools } from "./Decision";
import { MessageBody } from "./MessageBody";
import { MessageCard } from "./MessageCard";
import { PersonName } from "@/components/profile/PersonName";
import { When } from "./When";

const line = "flex items-start gap-2 rounded-xl px-3 py-2 text-sm";
const grey = "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200";

/** One message of a discussion: who, when, the text, and everything that was done to it. */
export function Message({ m, thread, reader, landed = false }: { m: MessageView; thread: ThreadView; reader: Reader | null; /** The link led to this message. :target alone misses a link followed inside the site. */ landed?: boolean }) {
  const anchor = m.id ? `m-${m.id}` : "m-0";
  const place = "scroll-mt-24 px-4 py-5 lg:px-8 lg:py-6";
  if (m.state === "deleted" || !m.author)
    return (
      <div id={anchor} className={cn(place, "text-sm text-slate-600 dark:text-slate-400")}>
        <p className="flex items-center gap-2">
          <EyeOff className="size-4 shrink-0" aria-hidden />
          {m.state === "deleted" ? (m.id ? "התגובה נמחקה על ידי הכותב." : "הטקסט שפתח את הדיון נמחק על ידי הכותב.") : `התגובה הוסתרה על ידי מנהל האתר.${m.hidden?.reason ? ` ${because(m.hidden.reason)}.` : ""}`}
        </p>
        {m.id === 0 && m.author && reader?.manages && (
          <MessageCard threadId={thread.id} id={0} deleted author={m.author} mine={m.mine} signedIn={false} canWrite={false} manages locked={thread.locked !== null} hidden={thread.hidden} thanks={0} thanked={false} text="" doc={null} canAccept={false} accepted={false} answered pinned={thread.pinned} warning={null} reports={m.reports} notices={null}>
            {null}
          </MessageCard>
        )}
      </div>
    );

  const manages = reader?.manages ?? false;
  const accepted = thread.accepted?.id === m.id;
  const good = accepted && !thread.accepted!.risk;
  const context = { threadId: thread.id, quotes: thread.quotes, me: reader?.id };
  return (
    <article id={anchor} data-landed={landed || undefined} aria-label={`${m.id ? "תגובה" : "ההודעה הראשונה"} של ${m.author.name}`} className={cn(place, "message-target transition-colors", good && "border-s-4 border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40", m.state === "hidden" && "bg-violet-50/70 dark:bg-violet-950/30")}>
      {accepted && (
        <p className={cn("mb-3 flex flex-wrap items-center gap-x-2 text-sm", good && "text-emerald-900 dark:text-emerald-200")}>
          <CheckCircle2 className="size-5 shrink-0" aria-hidden />
          <b>התשובה שעזרה</b>
          <span>{thread.accepted!.byManager ? "סומנה על ידי מנהל האתר." : "סומנה על ידי מי ששאל. זו לא בדיקה מקצועית."}</span>
          {thread.accepted!.editedSince && <b>התשובה נערכה אחרי שסומנה.</b>}
        </p>
      )}
      <header className="flex items-center gap-3">
        <Avatar person={m.author} className="lg:size-11!" />
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <PersonName person={m.author} className="font-bold" />
            {m.author.manager && <ManagerBadge />}
            {m.id > 0 && m.author.id === thread.authorId && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">פתח/ה את הדיון</span>}
          </p>
          <p className="text-[13px] text-slate-600 dark:text-slate-400">
            <a href={m.id ? messageHref(thread.id, m.id) : `/community/${thread.id}`} className="hover:underline">
              <When date={m.createdAt} />
            </a>
            {m.editedAt && (
              <>
                {" · "}נערך על ידי הכותב <When date={m.editedAt} />
              </>
            )}
          </p>
        </div>
      </header>

      <div className="mt-3 lg:ms-14">
        {m.warning && (
          <p role="note" className={cn(line, "mb-3 bg-rose-50 font-semibold text-rose-900 ring-1 ring-rose-300 dark:bg-rose-950/50 dark:text-rose-100 dark:ring-rose-800")}>
            <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
            <span>
              אזהרת בטיחות ממנהל האתר: <span className="whitespace-pre-wrap">{m.warning}</span>
            </span>
          </p>
        )}
        {m.caution && !m.warning && (
          <p role="note" className={cn(line, "mb-3 bg-amber-50 font-semibold text-amber-900 ring-1 ring-amber-300 dark:bg-amber-950/40 dark:text-amber-100 dark:ring-amber-800")}>
            <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
            דווח שאולי יש כאן עצה מסוכנת. אל תפעלו לפיה עד שנבדוק.
          </p>
        )}
        <MessageCard
          threadId={thread.id}
          id={m.id}
          author={m.author}
          mine={m.mine}
          signedIn={reader !== null}
          canWrite={reader !== null && !reader.suspended}
          manages={manages}
          locked={thread.locked !== null}
          hidden={m.state === "hidden"}
          thanks={m.thanks}
          thanked={m.thanked}
          text={m.text}
          doc={m.mine || manages ? m.doc : null}
          title={m.id === 0 ? thread.title : undefined}
          canAccept={m.id > 0 && (accepted || m.author.id !== thread.authorId) && reader !== null && !reader.suspended && (reader.id === thread.authorId || manages)}
          accepted={accepted}
          answered={thread.replyCount > 0}
          pinned={thread.pinned}
          warning={m.warning}
          reports={m.reports}
          notices={
            <>
              {m.edited && (
                <p className={cn(line, grey, "mt-3")}>
                  <Pencil className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span>
                    <b>נערך על ידי מנהל האתר</b> · <span className="[unicode-bidi:isolate]">{shortDate(m.edited.at)}</span> · {because(m.edited.reason)}
                  </span>
                </p>
              )}
              {m.state === "hidden" && (
                <p className={cn(line, grey, "mt-3")}>
                  <EyeOff className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span>
                    <b>{m.id ? "ההודעה מוסתרת מהמבקרים" : "הדיון מוסתר מהמבקרים"}</b>
                    {m.hidden?.reason && ` · ${because(m.hidden.reason)}`}
                  </span>
                </p>
              )}
              {m.decision && <DecisionNote d={m.decision} mine={m.mine} manages={manages} context={context} />}
            </>
          }
        >
          <MessageBody doc={m.doc!} {...context} />
        </MessageCard>
      </div>
    </article>
  );
}

/** For the author and the managers only: the explanation, the original text and the appeal. */
export function DecisionNote({ d, mine, manages, context }: { d: DecisionView; mine: boolean; manages: boolean; context: { threadId: number; quotes: ThreadView["quotes"]; me?: string } }) {
  if (!d.note && !d.original && !d.appeal && !(mine && d.canAppeal)) return null;
  return (
    <div className="mt-2 rounded-xl p-3 text-sm ring-1 ring-slate-300 dark:ring-slate-600">
      <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">{mine ? "רק אתם ומנהלי האתר רואים את זה" : "רק הכותב ומנהלי האתר רואים את זה"}</p>
      {d.note && (
        <p className="mt-1">
          <b>הסבר ממנהל האתר:</b> <span className="whitespace-pre-wrap">{d.note}</span>
        </p>
      )}
      {d.original && (
        <details className="mt-1">
          <summary className="flex min-h-11 cursor-pointer items-center font-bold underline underline-offset-4 md:min-h-8">הצגת הנוסח המקורי</summary>
          <div className="mt-1 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
            <MessageBody doc={d.original} {...context} />
          </div>
          {manages && <OriginalTools logId={d.id} />}
        </details>
      )}
      {d.appeal && <AppealState appeal={d.appeal} mine={mine} />}
      {mine && d.canAppeal && <AppealForm logId={d.id} />}
    </div>
  );
}

export function AppealState({ appeal, mine }: { appeal: NonNullable<DecisionView["appeal"]>; mine: boolean }) {
  return (
    <div className="mt-1 space-y-1">
      <p>
        <b>{mine ? "הערעור שלך:" : "ערעור:"}</b> <span className="whitespace-pre-wrap">{appeal.text}</span>
      </p>
      <p>
        <b>{appeal.accepted === null ? "עוד לא נענה. נבדוק שוב ונשלח התראה." : appeal.accepted ? "הערעור התקבל." : "הערעור נדחה."}</b> {appeal.answer}
      </p>
    </div>
  );
}
