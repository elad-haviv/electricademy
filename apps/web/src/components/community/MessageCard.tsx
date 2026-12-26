"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, CheckCircle2, EyeOff, Flag, Heart, Link2, Lock, LockOpen, MoreHorizontal, Pencil, Pin, PinOff, Quote, Reply, Shield, ShieldAlert, Trash2, UserX } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button, cn } from "@electricademy/ui";
import { acceptAnswer, deleteOwn, editOwn, reportMessage, toggleThanks } from "@/lib/community/actions";
import type { MessageDoc } from "@/lib/community/doc";
import { messageHref, REPORT_REASONS, SUSPENSIONS, type ReportReason, type Suspension } from "@/lib/community/labels";
import { dismissReports, editMessage, hideMessage, lockThread, pinThread, suspendMember, unhideMessage, unlockThread, warnMessage } from "@/lib/community/manage";
import { manageButtonClass } from "@/components/manage/styles";
import { askComposer } from "./events";
import type { EditorApi } from "./MessageEditor";
import { chosen, Chips, Editor, ErrorLine, noWhy, Panel, useToggle, WhyFields, type Why } from "./parts";
import { field, manageAction, quietButton } from "./styles";
import { useAct } from "./useAct";

export interface MessageCardProps {
  threadId: number;
  /** 0 = the opening message. */
  id: number;
  author: { id: string; name: string; manager: boolean };
  mine: boolean;
  /** Signed in, and may write. */
  canWrite: boolean;
  signedIn: boolean;
  manages: boolean;
  locked: boolean;
  hidden: boolean;
  /** The opening text was deleted by its author; the discussion is still managed. */
  deleted?: boolean;
  thanks: number;
  thanked: boolean;
  text: string;
  /** Only for those who may edit it. */
  doc: MessageDoc | null;
  title?: string;
  /** The reader may mark this reply as the one that helped. */
  canAccept: boolean;
  accepted: boolean;
  /** The opening message has replies of others. */
  answered: boolean;
  pinned?: boolean;
  warning: string | null;
  reports: { reason: ReportReason; detail: string | null; n: number }[];
  /** The text as it is shown, and the notices under it. */
  children: ReactNode;
  notices: ReactNode;
}

type Open = "more" | "edit" | "delete" | "report" | "manage-edit" | "hide" | "lock" | "warn" | "suspend";

/** A message with everything that can be done with it. Forms open in the message itself, never over the page. */
export function MessageCard(m: MessageCardProps) {
  const router = useRouter();
  const root = useRef<HTMLDivElement>(null);
  const { open, toggle, close } = useToggle<Open>();
  const { busy, error, setError, act } = useAct();
  const [said, setSaid] = useState("");
  const [why, setWhy] = useState<Why>(noWhy);
  const target = { type: m.id ? ("post" as const) : ("thread" as const), id: m.id || m.threadId };
  const icon = "size-4 shrink-0";

  /* ───────────── Quoting what is selected ───────────── */

  const picked = useRef("");
  const [hasPicked, setHasPicked] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const look = () => {
      const s = window.getSelection();
      const body = root.current?.querySelector("[data-message-text]");
      const words = s && !s.isCollapsed && body?.contains(s.anchorNode) && body.contains(s.focusNode) ? s.toString().trim() : "";
      clearTimeout(timer);
      if (words) {
        picked.current = words;
        setHasPicked(true);
        // a phone drops the selection as the button is touched, before the press arrives
      } else if (picked.current)
        timer = setTimeout(() => {
          picked.current = "";
          setHasPicked(false);
        }, 500);
    };
    document.addEventListener("selectionchange", look);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("selectionchange", look);
    };
  }, []);
  const quote = () => askComposer({ type: "quote", post: m.id, name: m.author.name, text: (picked.current || m.text).slice(0, 4000) });

  function show(what: Open) {
    setWhy(noWhy);
    setError(null);
    setSaid("");
    toggle(what);
  }
  async function done(run: () => Promise<{ ok: true } | { ok: false; error: string; reason?: string }>, words: string) {
    if (!(await act(run))) return;
    close();
    setSaid(words);
  }
  async function copyLink() {
    const href = m.id ? messageHref(m.threadId, m.id) : `/community/${m.threadId}`;
    try {
      await navigator.clipboard.writeText(window.location.origin + href);
      setSaid("הקישור הועתק.");
    } catch {
      setSaid(`הקישור להודעה: ${window.location.origin}${href}`);
    }
    close();
  }

  const editing = open === "edit" || open === "manage-edit";
  const canReply = m.canWrite && !m.hidden && (!m.locked || m.manages);
  const manageTools = m.manages && !m.mine;
  const alert = m.reports.length > 0;

  return (
    <div ref={root}>
      {editing ? (
        <EditBox {...m} asManager={open === "manage-edit"} onClose={close} onDone={(words) => setSaid(words)} />
      ) : (
        <>
          {m.children}
          {m.notices}
          {m.signedIn || m.thanks > 0 ? (
            <div className="-ms-2.5 mt-2 flex flex-wrap items-center">
              {m.canWrite && !m.mine && !m.hidden ? (
                <button type="button" className={cn(quietButton, m.thanked && "text-rose-700! dark:text-rose-300!")} aria-pressed={m.thanked} disabled={busy} onClick={() => act(() => toggleThanks(target, !m.thanked))}>
                  <Heart className={cn(icon, m.thanked && "fill-current")} aria-hidden />
                  תודה{m.thanks > 0 && ` ${m.thanks}`}
                </button>
              ) : (
                m.thanks > 0 && (
                  <span className="inline-flex min-h-11 items-center gap-1.5 px-2.5 text-sm text-slate-600 md:min-h-9 dark:text-slate-400">
                    <Heart className={icon} aria-hidden />
                    {m.thanks === 1 ? "אדם אחד הודה" : `${m.thanks} אנשים הודו`}
                  </span>
                )
              )}
              {canReply && (
                <>
                  <button type="button" className={quietButton} onClick={() => askComposer(m.mine ? { type: "focus" } : { type: "reply", id: m.author.id, name: m.author.name })}>
                    <Reply className={icon} aria-hidden />
                    תגובה
                  </button>
                  <button type="button" className={cn(quietButton, hasPicked && "bg-brand-100 text-brand-800! dark:bg-brand-950 dark:text-brand-200!")} onMouseDown={(e) => e.preventDefault()} onClick={quote}>
                    <Quote className={cn(icon, "-scale-x-100")} aria-hidden />
                    {hasPicked ? "ציטוט הקטע שסימנת" : "ציטוט"}
                  </button>
                </>
              )}
              {m.canAccept && !m.hidden && (
                <button type="button" className={cn(quietButton, m.accepted && "text-emerald-800! dark:text-emerald-300!")} aria-pressed={m.accepted} disabled={busy} onClick={() => act(() => acceptAnswer(m.threadId, m.id, !m.accepted))}>
                  <CheckCircle2 className={icon} aria-hidden />
                  {m.accepted ? "ביטול הסימון" : m.manages ? "סימון כתשובה שעזרה" : "זה עזר לי"}
                </button>
              )}
              {m.signedIn && (
                <button type="button" className={cn(quietButton, "ms-auto")} aria-expanded={open === "more"} aria-label={`עוד פעולות להודעה של ${m.author.name}`} onClick={() => show("more")}>
                  <MoreHorizontal className="size-5" aria-hidden />
                </button>
              )}
            </div>
          ) : null}
          {open === "more" && (
            <div className="flex flex-wrap items-center rounded-xl bg-slate-100 px-1 dark:bg-slate-800/60">
              <button type="button" className={quietButton} onClick={copyLink}>
                <Link2 className={icon} aria-hidden />
                העתקת קישור
              </button>
              {m.mine && (
                <>
                  {!m.hidden && m.canWrite && (
                    <button type="button" className={quietButton} onClick={() => show("edit")}>
                      <Pencil className={icon} aria-hidden />
                      עריכה
                    </button>
                  )}
                  <button type="button" className={quietButton} onClick={() => show("delete")}>
                    <Trash2 className={icon} aria-hidden />
                    מחיקה
                  </button>
                </>
              )}
              {!m.mine && m.canWrite && !m.manages && (
                <button type="button" className={quietButton} onClick={() => show("report")}>
                  <Flag className={icon} aria-hidden />
                  דיווח למנהל
                </button>
              )}
            </div>
          )}
        </>
      )}

      {(manageTools || (m.manages && m.id === 0)) && !editing && (
        <div className="mt-1">
          {alert && (
            <div className="mb-1 flex flex-wrap items-center gap-x-3 rounded-xl bg-violet-100 px-3 py-1 text-sm font-semibold text-violet-900 dark:bg-violet-900 dark:text-violet-100">
              <Flag className={icon} aria-hidden />
              <span className="py-1">
                {m.reports.map((r) => `${REPORT_REASONS[r.reason]}${r.n > 1 ? ` (${r.n})` : ""}${r.detail ? `: ${r.detail}` : ""}`).join(" · ")}
              </span>
              <button type="button" disabled={busy} className={cn(manageAction, "ms-auto")} onClick={() => done(() => dismissReports(target), "הדיווחים נסגרו, וההודעה נשארה כמו שהיא.")}>
                <Check className={icon} aria-hidden />
                ההודעה בסדר
              </button>
            </div>
          )}
          <div role="group" aria-label={`כלי ניהול להודעה של ${m.author.name}`} className="flex flex-wrap items-center rounded-xl bg-violet-50 px-1 dark:bg-violet-950/60">
            <span className="inline-flex items-center gap-1 ps-2 text-xs font-bold text-violet-800 sm:pe-2 dark:text-violet-200">
              <Shield className="size-4" aria-hidden />
              <span className="max-sm:sr-only">ניהול</span>
            </span>
            {manageTools && (
              <>
                {!m.hidden && !m.deleted && (
                  <button type="button" className={manageAction} onClick={() => show("manage-edit")}>
                    <Pencil className={icon} aria-hidden />
                    עריכה
                  </button>
                )}
                {m.hidden ? (
                  <button type="button" disabled={busy} className={manageAction} onClick={() => done(() => unhideMessage(target), "ההודעה חזרה לאתר, והכותב קיבל על כך התראה.")}>
                    <EyeOff className={icon} aria-hidden />
                    החזרה לאתר
                  </button>
                ) : (
                  <button type="button" className={manageAction} aria-expanded={open === "hide"} onClick={() => show("hide")}>
                    <EyeOff className={icon} aria-hidden />
                    {m.id ? "הסתרה" : "הסתרת הדיון"}
                  </button>
                )}
                {!m.hidden && !m.deleted && (
                  <button type="button" className={manageAction} aria-expanded={open === "warn"} onClick={() => show("warn")}>
                    <ShieldAlert className={icon} aria-hidden />
                    <span className="sm:hidden">אזהרה</span>
                    <span className="max-sm:hidden">אזהרת בטיחות</span>
                  </button>
                )}
              </>
            )}
            {m.id === 0 && (
              <>
                <button type="button" disabled={busy} className={manageAction} onClick={() => done(() => pinThread(m.threadId, !m.pinned), m.pinned ? "הדיון כבר לא נעוץ." : "הדיון נעוץ בראש הרשימה.")}>
                  {m.pinned ? <PinOff className={icon} aria-hidden /> : <Pin className={icon} aria-hidden />}
                  {m.pinned ? "ביטול נעיצה" : "נעיצה"}
                </button>
                {m.locked ? (
                  <button type="button" disabled={busy} className={manageAction} onClick={() => done(() => unlockThread(m.threadId), "הדיון פתוח שוב לתגובות.")}>
                    <LockOpen className={icon} aria-hidden />
                    פתיחה לתגובות
                  </button>
                ) : (
                  <button type="button" className={manageAction} aria-expanded={open === "lock"} onClick={() => show("lock")}>
                    <Lock className={icon} aria-hidden />
                    נעילה
                  </button>
                )}
              </>
            )}
            {manageTools && !m.author.manager && (
              <button type="button" className={manageAction} aria-expanded={open === "suspend"} onClick={() => show("suspend")}>
                <UserX className={icon} aria-hidden />
                <span className="sm:hidden">השעיה</span>
                <span className="max-sm:hidden">השעיית הכותב</span>
              </button>
            )}
          </div>
        </div>
      )}

      {open === "delete" && (
        <Panel title={m.id ? "למחוק את התגובה?" : m.answered ? "למחוק את מה שכתבת?" : "למחוק את הדיון?"}>
          <p className="text-sm">{!m.id && m.answered ? "יש כאן תגובות של אחרים, ולכן הכותרת והתגובות יישארו. רק הטקסט שלך יימחק." : "אי אפשר לשחזר הודעה שנמחקה."}</p>
          <ErrorLine error={error} />
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={busy}
              onClick={async () => {
                const r = await act(() => deleteOwn(target), false);
                if (!r) return;
                if (r.gone) router.push("/community");
                router.refresh();
                close();
              }}
            >
              מחיקה
            </Button>
            <button type="button" className={quietButton} onClick={close}>
              ביטול
            </button>
          </div>
        </Panel>
      )}
      {open === "report" && <ReportPanel busy={busy} error={error} onClose={close} onSend={(reason, detail) => done(() => reportMessage({ target, reason, detail }), "הדיווח התקבל, ותגיע אליך התראה כשנבדוק אותו. הכותב לא יידע מי דיווח.")} />}
      {open === "hide" && (
        <Panel manage title={m.id ? "הסתרת ההודעה" : "הסתרת הדיון"}>
          <p className="text-sm">
            {m.id ? "במקום ההודעה יופיע לכולם שמנהל האתר הסתיר אותה, ולמה. הודעת ספאם נעלמת בלי סימן." : "הדיון ייעלם מהרשימה. מי שיגיע אליו בקישור יראה שמנהל האתר הסתיר אותו."} הכותב יקבל התראה ויוכל לערער. אפשר להחזיר בכל רגע.
          </p>
          <WhyFields value={why} onChange={setWhy} />
          <ErrorLine error={error} />
          <Buttons busy={busy} ready={why.reason !== null} label="הסתרה" onGo={() => done(() => hideMessage(target, chosen(why)), "ההודעה הוסתרה.")} onClose={close} />
        </Panel>
      )}
      {open === "lock" && (
        <Panel manage title="נעילת הדיון">
          <p className="text-sm">הדיון יישאר גלוי, ואי אפשר יהיה להוסיף לו תגובות. בתחתית הדיון יופיע לכולם שהוא ננעל, ולמה.</p>
          <WhyFields value={why} onChange={setWhy} />
          <ErrorLine error={error} />
          <Buttons busy={busy} ready={why.reason !== null} label="נעילה" onGo={() => done(() => lockThread(m.threadId, chosen(why)), "הדיון ננעל.")} onClose={close} />
        </Panel>
      )}
      {open === "warn" && <WarnPanel first={m.warning} busy={busy} error={error} onClose={close} onSend={(text) => done(() => warnMessage(target, text), text ? "האזהרה מופיעה מעל ההודעה." : "האזהרה הוסרה.")} />}
      {open === "suspend" && <SuspendPanel name={m.author.name} busy={busy} error={error} onClose={close} onSend={(period, w) => done(() => suspendMember(m.author.id, period, w), "הכתיבה הושעתה, והכותב קיבל התראה.")} />}

      {error && !["delete", "report", "hide", "lock", "warn", "suspend"].includes(open ?? "") && !editing && <ErrorLine error={error} />}
      <p role="status" className={cn("text-sm font-semibold", said && "mt-2")}>
        {said}
      </p>
    </div>
  );
}

function Buttons({ busy, ready, label, onGo, onClose }: { busy: boolean; ready: boolean; label: string; onGo: () => void; onClose: () => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={busy || !ready} className={manageButtonClass("solid")} onClick={onGo}>
        {label}
      </button>
      <button type="button" className={manageButtonClass("quiet")} onClick={onClose}>
        ביטול
      </button>
    </div>
  );
}

function ReportPanel({ busy, error, onSend, onClose }: { busy: boolean; error: { error: string } | null; onSend: (reason: ReportReason, detail: string) => void; onClose: () => void }) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [detail, setDetail] = useState("");
  return (
    <Panel title="מה הבעיה בהודעה?">
      <Chips legend="סיבה" options={REPORT_REASONS} value={reason} onChange={setReason} />
      <label className="block text-sm">
        <span className="mb-1 block font-bold">פרטים {reason === "other" ? "(חובה)" : "(לא חובה)"}</span>
        <textarea rows={2} maxLength={1000} value={detail} onChange={(e) => setDetail(e.target.value)} className={cn(field, "h-auto! w-full py-2")} />
      </label>
      {reason === "danger" && <p className="text-sm">עד שנבדוק, מעל ההודעה תופיע בקשה לא לפעול לפיה.</p>}
      <ErrorLine error={error} />
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy || !reason} onClick={() => reason && onSend(reason, detail)}>
          שליחת הדיווח
        </Button>
        <button type="button" className={quietButton} onClick={onClose}>
          ביטול
        </button>
      </div>
    </Panel>
  );
}

function WarnPanel({ first, busy, error, onSend, onClose }: { first: string | null; busy: boolean; error: { error: string } | null; onSend: (text: string) => void; onClose: () => void }) {
  const [text, setText] = useState(first ?? "");
  return (
    <Panel manage title="אזהרת בטיחות מעל ההודעה">
      <p className="text-sm">ההודעה נשארת כמו שהיא, ומעליה מופיעה האזהרה שלך לכולם. מתאים לטעות מקצועית שכדאי שיראו ויבינו למה היא מסוכנת.</p>
      <label className="block text-sm">
        <span className="mb-1 block font-bold">האזהרה</span>
        <textarea rows={2} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} className={cn(field, "h-auto! w-full py-2")} />
      </label>
      <ErrorLine error={error} />
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy || !text.trim()} className={manageButtonClass("solid")} onClick={() => onSend(text)}>
          הצגת האזהרה
        </button>
        {first && (
          <button type="button" disabled={busy} className={manageButtonClass("outline")} onClick={() => onSend("")}>
            הסרת האזהרה
          </button>
        )}
        <button type="button" className={manageButtonClass("quiet")} onClick={onClose}>
          ביטול
        </button>
      </div>
    </Panel>
  );
}

function SuspendPanel({ name, busy, error, onSend, onClose }: { name: string; busy: boolean; error: { error: string } | null; onSend: (period: Suspension, why: ReturnType<typeof chosen>) => void; onClose: () => void }) {
  const [period, setPeriod] = useState<Suspension | null>(null);
  const [why, setWhy] = useState<Why>(noWhy);
  return (
    <Panel manage title={`השעיית הכתיבה של ${name}`}>
      <p className="text-sm">ההשעיה חוסמת כתיבה בקהילה ובדיוני שאלות הרישוי. הקריאה, הלימוד והמנוי לא משתנים. ההשעיה לא מוצגת לאחרים, והמושעה רואה את הסיבה ויכול לערער.</p>
      <Chips legend="לכמה זמן" options={SUSPENSIONS} value={period} onChange={setPeriod} />
      <WhyFields value={why} onChange={setWhy} who="רק המושעה יראה אותה" />
      <ErrorLine error={error} />
      <Buttons busy={busy} ready={period !== null && why.reason !== null} label="השעיה" onGo={() => period && onSend(period, chosen(why))} onClose={onClose} />
    </Panel>
  );
}

function EditBox({ asManager, onClose, onDone, ...m }: MessageCardProps & { asManager: boolean; onClose: () => void; onDone: (words: string) => void }) {
  const api = useRef<EditorApi | null>(null);
  const [why, setWhy] = useState<Why>(noWhy);
  const [title, setTitle] = useState(m.title ?? "");
  // what the message said when the editing began, whatever the page shows by now
  const [was] = useState(m.text);
  const { busy, error, act } = useAct();
  const target = { type: m.id ? ("post" as const) : ("thread" as const), id: m.id || m.threadId };
  async function save() {
    if (!api.current || (asManager && !why.reason)) return;
    const doc = api.current.json();
    const r = await act<{ ok: true } | { ok: false; error: string; reason?: string }>(() => (asManager ? editMessage(target, { doc, was }, chosen(why)) : editOwn({ target, doc, was, ...(m.id === 0 && { title }) })));
    if (!r) return;
    onDone(asManager ? "העריכה נשמרה, ומתחת להודעה מופיע שמנהל האתר ערך אותה. הכותב קיבל התראה." : "ההודעה עודכנה.");
    onClose();
  }
  return (
    <div className={cn("space-y-3", asManager && "rounded-2xl bg-violet-50 p-3 ring-1 ring-violet-200 lg:p-4 dark:bg-violet-950/60 dark:ring-violet-800")}>
      {asManager && (
        <div className="space-y-1 text-sm">
          <p className="text-base font-bold">עריכת ההודעה של <bdi>{m.author.name}</bdi></p>
          <p>מתחת להודעה יופיע לכולם שמנהל האתר ערך אותה, ולמה. הכותב יקבל התראה, יראה את הנוסח המקורי ויוכל לערער.</p>
          <p>עורכים רק כדי להסיר או לסדר. כדי לתקן טעות מקצועית עדיף להגיב, או להוסיף אזהרת בטיחות.</p>
        </div>
      )}
      {!asManager && m.id === 0 && (
        <label className="block text-sm">
          <span className="mb-1 block font-bold">כותרת</span>
          <input value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} className={cn(field, "w-full")} />
        </label>
      )}
      <Editor label="עריכת ההודעה" initial={m.doc ?? undefined} threadId={m.threadId} autoFocus readOnly={busy} onReady={(e) => (api.current = e)} onSubmit={save} />
      {asManager && <WhyFields forEdit value={why} onChange={setWhy} />}
      <ErrorLine error={error} />
      <div className="flex flex-wrap gap-2">
        {asManager ? (
          <button type="button" disabled={busy || !why.reason} className={manageButtonClass("solid")} onClick={save}>
            שמירת העריכה
          </button>
        ) : (
          <Button disabled={busy} onClick={save}>
            שמירה
          </Button>
        )}
        <button type="button" className={asManager ? manageButtonClass("quiet") : quietButton} onClick={onClose}>
          ביטול
        </button>
      </div>
    </div>
  );
}
