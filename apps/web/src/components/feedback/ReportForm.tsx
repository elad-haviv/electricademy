"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { Button, buttonClass, cn } from "@electricademy/ui";
import { field } from "@/components/community/styles";
import { ErrorLine } from "@/components/community/parts";
import { useAct } from "@/components/community/useAct";
import { sendFeedback } from "@/lib/feedback/actions";
import { FEEDBACK_KINDS, NOTE_MAX, type FeedbackKind } from "@/lib/feedback/labels";
import { XP_KINDS } from "@/lib/xp";
import { dropDraft, readDraft, saveDraft } from "./draft";

/** The place in the page that was marked before the form was opened. */
export interface Marked {
  excerpt?: string;
  /** The nearest heading, in words, and its id. */
  place?: string;
  spot?: string;
}

/** What is wrong, in the reporter's words. The page itself is known, so nothing is asked about it. */
export function ReportForm({ about, marked, onClose }: { about: string; marked?: Marked; onClose?: () => void }) {
  const [draft] = useState(() => readDraft(about));
  const [where, setWhere] = useState<Marked>(marked?.excerpt ? marked : { ...draft?.marked, ...marked });
  const [kind, setKind] = useState<FeedbackKind | null>(draft?.kind ?? null);
  const [note, setNote] = useState(draft?.note ?? "");
  const [sent, setSent] = useState(false);
  const { busy, error, act } = useAct();
  const router = useRouter();
  const done = useRef<HTMLDivElement>(null);
  const name = useId();

  useEffect(() => {
    if (sent) return;
    if (note.trim()) saveDraft({ about, note, kind, marked: where });
    else dropDraft(about);
  }, [about, note, kind, where, sent]);
  useEffect(() => {
    if (sent) done.current?.focus();
  }, [sent]);

  if (sent)
    return (
      <div ref={done} tabIndex={-1} className="space-y-4 outline-none">
        <p role="status" className="text-lg font-bold">
          תודה, הדיווח נשלח.
        </p>
        <p>
          נבדוק אותו ונשלח לכם התראה. אם הוא יתקבל, תקבלו <bdi>{XP_KINDS.feedback} XP</bdi>.
        </p>
        {onClose && <Button onClick={onClose}>סגירה</Button>}
      </div>
    );

  const signIn = () => {
    saveDraft({ about, note, kind, marked: where, resume: true });
    router.push(`/login?callbackUrl=${encodeURIComponent(window.location.pathname + window.location.search)}`);
  };
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await act(() => sendFeedback({ about, ...where, kind, note }), false)) {
          dropDraft(about);
          setSent(true);
        }
      }}
    >
      {where.excerpt && (
        <div className="flex items-start gap-2 rounded-xl bg-slate-100 p-3 dark:bg-slate-800">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">הקטע שסימנתם</p>
            <blockquote className="line-clamp-3 wrap-anywhere whitespace-pre-line text-slate-700 dark:text-slate-300" dir="auto">
              {where.excerpt}
            </blockquote>
          </div>
          <button type="button" aria-label="הסרת הקטע" title="הסרת הקטע" onClick={() => setWhere({})} className="-m-1.5 grid size-11 shrink-0 place-items-center rounded-full hover:bg-slate-200 dark:hover:bg-slate-700">
            <X className="size-4" aria-hidden />
          </button>
        </div>
      )}
      <label className="block">
        <span className="mb-1.5 block font-bold">מה הטעות, ומה צריך להיות כתוב?</span>
        <textarea data-autofocus required rows={4} maxLength={NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} aria-describedby={`${name}-hint`} className={cn(field, "h-auto! w-full py-2")} />
      </label>
      <p id={`${name}-hint`} className="-mt-3 text-sm text-slate-600 dark:text-slate-400">
        העמוד שבו אתם נמצאים מצורף לדיווח. אל תכתבו פרטים אישיים.
      </p>
      <fieldset>
        <legend className="mb-1.5 text-sm font-bold">סוג הבעיה (לא חובה)</legend>
        <div className="flex flex-wrap gap-2">
          {(Object.entries(FEEDBACK_KINDS) as [FeedbackKind, string][]).map(([key, label]) => (
            <label
              key={key}
              className="inline-flex min-h-11 cursor-pointer items-center rounded-full bg-white px-3.5 text-sm font-semibold ring-1 ring-control has-checked:bg-slate-900 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-600 md:min-h-9 dark:bg-slate-950 dark:ring-control-dark dark:has-checked:bg-slate-100 dark:has-checked:text-slate-900"
            >
              {/* a second click takes the choice off, as it is not a must */}
              <input type="radio" name={name} className="sr-only" checked={kind === key} onChange={() => setKind(key)} onClick={() => kind === key && setKind(null)} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      {error?.reason === "signed-out" ? (
        <div role="alert" className="space-y-3 rounded-xl bg-brand-50 p-4 dark:bg-brand-950/60">
          <p className="font-semibold">{error.error}</p>
          <button type="button" onClick={signIn} className={buttonClass("primary", "min-h-11")}>
            כניסה לאתר
          </button>
        </div>
      ) : (
        <>
          <ErrorLine error={error} />
          <Button type="submit" disabled={busy || note.trim().length < 5} className="min-h-11">
            {busy ? "שולחים…" : "שליחה"}
          </Button>
        </>
      )}
    </form>
  );
}
