import type { ReactNode } from "react";
import { CheckCircle2, EyeOff, Pencil, TriangleAlert } from "lucide-react";
import { cn } from "@electricademy/ui";
import { because, messageHref, shortDate } from "@/lib/community/labels";
import type { DecisionView, MessageView, Reader, ThreadView } from "@/lib/community/store";
import { Avatar, ManagerBadge } from "./Avatar";
import { AppealForm, OriginalTools } from "./Decision";
import { MessageBody } from "./MessageBody";
import { MessageCard } from "./MessageCard";
import { PersonName } from "@/components/profile/PersonName";
import { sheet } from "./styles";
import { When } from "./When";

const line = "flex items-start gap-2 rounded-xl px-3 py-2 text-sm";
/** On the opening's white sheet, and on the page itself, where the replies are. */
const grey = "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200";
const white = "bg-white text-slate-800 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-800";

/** The message that opened the discussion, as a sheet with the site's navy head: the title and who asks. The replies have neither. */
function Opening({ head, author, hidden = false, after, label, children }: { head: ReactNode; author?: ReactNode; hidden?: boolean; after?: ReactNode; label: string; children: ReactNode }) {
  return (
    <article id="m-0" aria-label={label} className={cn(sheet, "opening message-target max-lg:-mx-4 max-lg:rounded-none max-lg:ring-0")}>
      <div className="on-dark bg-[#0d1a4a] px-4 py-5 text-white lg:rounded-t-3xl lg:px-8 lg:py-7 dark:border-b dark:border-white/15">
        {head}
        {author && <div className="mt-5">{author}</div>}
      </div>
      <div className={cn("px-4 py-5 lg:px-8 lg:py-6", !after && "lg:rounded-b-3xl", hidden && "bg-violet-50/70 dark:bg-violet-950/30")}>{children}</div>
      {after && <div className="flow-root">{after}</div>}
    </article>
  );
}

interface OpeningParts {
  /** What stands above the author on the navy head: the topic and the title. */
  head: ReactNode;
  /** The managers' tools for the title. */
  tools?: ReactNode;
  /** At the end of the sheet: the reply that helped. */
  after?: ReactNode;
}

/** One message of a discussion: who, when, the text, and everything that was done to it. `opening` = the one that opened it. */
export function Message({ m, thread, reader, opening, landed = false }: { m: MessageView; thread: ThreadView; reader: Reader | null; opening?: OpeningParts; /** The link led to this message. :target alone misses a link followed inside the site. */ landed?: boolean }) {
  const place = "scroll-mt-24 py-5 lg:px-8";
  if (m.state === "deleted" || !m.author) {
    const gone = (
      <div className="text-sm text-slate-600 dark:text-slate-400">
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
    if (opening)
      return (
        <Opening head={opening.head} after={opening.after} label="ההודעה הראשונה">
          {opening.tools}
          {gone}
        </Opening>
      );
    return (
      <div id={`m-${m.id}`} className={place}>
        {gone}
      </div>
    );
  }

  const manages = reader?.manages ?? false;
  const accepted = thread.accepted?.id === m.id;
  const good = accepted && !thread.accepted!.risk;
  const context = { threadId: thread.id, quotes: thread.quotes, me: reader?.id };
  const hidden = m.state === "hidden";
  const plain = opening ? grey : white;
  const small = opening ? "text-brand-100" : "text-slate-600 dark:text-slate-400";
  const label = `${m.id ? "תגובה" : "ההודעה הראשונה"} של ${m.author.name}`;

  const author = (
    <header className="flex items-center gap-3">
      <Avatar person={m.author} className={opening ? "size-11! ring-2 ring-white/25 lg:size-12!" : "size-9!"} />
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <PersonName person={m.author} className={cn("font-bold", !opening && "text-[15px]")} />
          {m.author.manager && <ManagerBadge onDark={!!opening} />}
          {m.id > 0 && m.author.id === thread.authorId && <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">פתח/ה את הדיון</span>}
        </p>
        <p className={cn("text-[13px]", small)}>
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
  );
  const content = (
    <>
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
              <p className={cn(line, plain, "mt-3")}>
                <Pencil className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>
                  <b>נערך על ידי מנהל האתר</b> · <span className="[unicode-bidi:isolate]">{shortDate(m.edited.at)}</span> · {because(m.edited.reason)}
                </span>
              </p>
            )}
            {m.state === "hidden" && (
              <p className={cn(line, plain, "mt-3")}>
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
    </>
  );

  if (opening)
    return (
      <Opening head={opening.head} author={author} hidden={hidden} after={opening.after} label={label}>
        {opening.tools}
        {content}
      </Opening>
    );
  return (
    <article
      id={`m-${m.id}`}
      data-landed={landed || undefined}
      aria-label={label}
      data-box={good || hidden ? "" : undefined}
      className={cn(
        place,
        "message-target rounded-2xl transition-colors",
        (good || hidden) && "my-3 max-lg:-mx-2 max-lg:px-2",
        good && !hidden && "bg-emerald-50 ring-1 ring-emerald-300 dark:bg-emerald-950/40 dark:ring-emerald-800",
        hidden && "bg-violet-50 ring-1 ring-violet-200 dark:bg-violet-950/30 dark:ring-violet-900",
      )}
    >
      {accepted && (
        <p className={cn("mb-3 flex flex-wrap items-center gap-x-2 text-sm", good && "text-emerald-900 dark:text-emerald-200")}>
          <CheckCircle2 className="size-5 shrink-0" aria-hidden />
          <b>התשובה שעזרה</b>
          <span>{thread.accepted!.byManager ? "סומנה על ידי מנהל האתר." : "סומנה על ידי מי ששאל. זו לא בדיקה מקצועית."}</span>
          {thread.accepted!.editedSince && <b>התשובה נערכה אחרי שסומנה.</b>}
        </p>
      )}
      {author}
      <div className="mt-3 lg:ms-12">{content}</div>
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
