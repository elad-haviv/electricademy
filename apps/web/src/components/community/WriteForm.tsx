"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { JSONContent } from "@tiptap/core";
import Link from "next/link";
import { Button, cn } from "@electricademy/ui";
import { createReply, createThread, setDisplayName, similarThreads } from "@/lib/community/actions";
import { privateDetail } from "@/lib/community/doc";
import { messageHref } from "@/lib/community/labels";
import { COMMUNITY_TAGS } from "@/lib/labels";
import { dropDraft, readDraft, saveDraft, type Draft } from "./drafts";
import { onComposerRequest, type ComposerRequest } from "./events";
import type { EditorApi } from "./MessageEditor";
import { Editor, ErrorLine, NameField } from "./parts";
import { field, quietButton } from "./styles";
import { useAct } from "./useAct";

export interface Writer {
  id: string;
  name: string;
  /** false until the member chose how they are called here. */
  named: boolean;
}

const textOf = (n: JSONContent): string => (n.type === "quote" ? "" : (n.text ?? "") + (n.content ?? []).map(textOf).join(" "));

/** What a new discussion and a reply share: the editor, a draft kept in the browser, the name and the button. */
function useWriting(me: Writer, draftKey: string, extra?: () => Pick<Draft, "title" | "tag">) {
  const [draft] = useState<Draft | null>(() => (typeof window === "undefined" ? null : readDraft(draftKey)));
  const api = useRef<EditorApi | null>(null);
  const waiting = useRef<ComposerRequest[]>([]);
  const [restored, setRestored] = useState(false);
  const [empty, setEmpty] = useState(true);
  const [name, setName] = useState(me.named ? "" : me.name);
  /** The writer was told that a phone number or an address will be seen by everyone. */
  const [asked, setAsked] = useState<"phone" | "email" | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const { busy, error, setError, act } = useAct();
  const latest = useRef(extra);
  useEffect(() => {
    latest.current = extra;
  });

  function keep() {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const e = api.current;
      if (!e) return;
      const more = latest.current?.();
      if (e.isEmpty() && !more?.title) dropDraft(draftKey);
      else saveDraft(draftKey, { doc: e.json(), ...more });
    }, 800);
  }
  function serve(r: ComposerRequest) {
    const e = api.current;
    if (!e) return void waiting.current.push(r);
    if (r.type === "quote") e.quote(r.post, r.name, r.text);
    else if (r.type === "reply") e.mention(r.id, r.name);
    else e.focus();
  }
  function published() {
    clearTimeout(timer.current);
    dropDraft(draftKey);
    setAsked(null);
    setRestored(false);
  }
  /** false = the writer has something to answer first. */
  function ready(text = "") {
    const found = api.current ? privateDetail(`${text} ${textOf(api.current.json())}`) : null;
    if (found && !asked) {
      setAsked(found);
      return false;
    }
    return true;
  }

  const editor = {
    initial: draft?.doc,
    onReady: (e: EditorApi) => {
      api.current = e;
      setEmpty(e.isEmpty());
      if (draft && !e.isEmpty()) setRestored(true);
      waiting.current.splice(0).forEach(serve);
    },
    onChange: (_: JSONContent, isEmpty: boolean) => {
      setEmpty(isEmpty);
      setAsked(null);
      if (error) setError(null);
      keep();
    },
  };
  return { draft, api, editor, empty, name, setName, busy, error, act, serve, published, ready, asked, restored, setRestored, keep };
}
type Writing = ReturnType<typeof useWriting>;

function Notes({ w, children }: { w: Writing; children?: ReactNode }) {
  return (
    <>
      {w.restored && (
        <p role="status" className="flex flex-wrap items-center gap-x-2 text-sm">
          זו הטיוטה שלך מהפעם הקודמת.
          <button
            type="button"
            className={quietButton}
            onClick={() => {
              w.api.current?.clear();
              w.published();
            }}
          >
            מחיקת הטיוטה
          </button>
        </p>
      )}
      {children}
      {w.asked && (
        <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-900">
          נראה שיש כאן {w.asked === "phone" ? "מספר טלפון" : "כתובת מייל"}. ההודעה גלויה לכל מי שנכנס לאתר. אם זה בסדר, לחצו שוב על הפרסום.
        </p>
      )}
      {w.error?.reason !== "name" && <ErrorLine error={w.error} />}
    </>
  );
}

const rules = (
  <span>
    בפרסום אתם מסכימים ל
    <Link href="/community/rules" className="font-semibold text-brand-700 underline underline-offset-4 dark:text-brand-300">
      כללי הקהילה
    </Link>
    .
  </span>
);

/** Below the button: who is writing, with a way to change it. */
function WritingAs({ me }: { me: Writer }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(me.name);
  const { busy, error, act } = useAct();
  if (!me.named) return null;
  const save = async () => {
    if (!busy && (await act(() => setDisplayName(name)))) setOpen(false);
  };
  if (!open)
    return (
      <span>
        כותבים בשם <bdi className="font-bold">{me.name}</bdi>.{" "}
        <button type="button" className="min-h-11 font-semibold underline underline-offset-4 md:min-h-0" onClick={() => setOpen(true)}>
          שינוי השם
        </button>
      </span>
    );
  return (
    <div className="basis-full space-y-2">
      <NameField value={name} onChange={setName} error={error?.error} onEnter={save} />
      <button type="button" disabled={busy} className={quietButton} onClick={save}>
        שמירת השם
      </button>
      <button type="button" className={quietButton} onClick={() => setOpen(false)}>
        ביטול
      </button>
    </div>
  );
}

const meta = "flex flex-wrap items-center gap-x-3 text-[13px] text-slate-600 dark:text-slate-400";

export function ReplyForm({ threadId, me, following }: { threadId: number; me: Writer; following: boolean }) {
  const router = useRouter();
  const w = useWriting(me, `${me.id}:${threadId}`);
  const [done, setDone] = useState("");
  const serve = useRef(w.serve);
  useEffect(() => {
    serve.current = w.serve;
  });
  useEffect(
    () =>
      onComposerRequest((r) => {
        document.getElementById("reply")?.scrollIntoView({ block: "center" });
        serve.current(r);
      }),
    [],
  );

  async function send() {
    if (w.empty || w.busy || !w.ready()) return;
    const r = await w.act(() => createReply({ threadId, doc: w.api.current!.json(), ...(!me.named && { name: w.name }) }), false);
    if (!r) return;
    w.published();
    w.api.current?.clear();
    setDone("התגובה פורסמה.");
    router.push(messageHref(threadId, r.id));
    router.refresh();
  }

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <Editor label="התגובה שלך" placeholder="כתבו תגובה. עם @ אפשר לתייג מישהו." threadId={threadId} readOnly={w.busy} {...w.editor} onSubmit={send} />
      {!me.named && <NameField value={w.name} onChange={w.setName} error={w.error?.reason === "name" ? w.error.error : undefined} />}
      <Notes w={w} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button type="submit" disabled={w.busy || w.empty} className="min-h-11 px-6! max-sm:w-full">
          {w.busy ? "מפרסם…" : "פרסום התגובה"}
        </Button>
        <p role="status" className="text-sm font-semibold">
          {done}
        </p>
      </div>
      <div className={meta}>
        <WritingAs me={me} />
        {rules}
        {!following && <span>אחרי הפרסום תקבלו כאן באתר התראה על כל תגובה חדשה בדיון.</span>}
      </div>
    </form>
  );
}

export function NewThreadForm({ me, lesson, tag: firstTag, title: firstTitle }: { me: Writer; lesson?: { path: string; title: string }; tag?: string; title?: string }) {
  const router = useRouter();
  const [title, setTitle] = useState(firstTitle ?? "");
  const [tag, setTag] = useState(firstTag ?? "");
  const now = useRef({ title, tag });
  useEffect(() => {
    now.current = { title, tag };
  });
  const w = useWriting(me, `${me.id}:new${lesson ? `:${lesson.path}` : ""}`, () => now.current);
  const [similar, setSimilar] = useState<{ id: number; title: string; replies: number }[]>([]);
  const { draft, editor } = w;

  useEffect(() => {
    if (title.trim().length < 5) return;
    let stale = false;
    const timer = setTimeout(async () => {
      const found = await similarThreads(title).catch(() => []);
      if (!stale) setSimilar(found);
    }, 400);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [title]);

  async function send() {
    if (w.busy || !w.ready(title)) return;
    const r = await w.act(() => createThread({ title, tag, doc: w.api.current?.json(), lessonPath: lesson?.path, ...(!me.named && { name: w.name }) }), false);
    if (!r) return;
    w.published();
    router.push(`/community/${r.id}`);
  }

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <label className="block">
        <span className="mb-1 block text-sm font-bold">כותרת</span>
        <input
          required
          minLength={5}
          maxLength={200}
          value={title}
          placeholder="לדוגמה: איך בוחרים חתך כבל למעגל של 32A?"
          onChange={(e) => {
            setTitle(e.target.value);
            w.keep();
          }}
          className={cn(field, "w-full")}
        />
      </label>
      {title.trim().length >= 5 && similar.length > 0 && (
        <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
          <p className="text-sm font-bold">אולי כבר ענו על זה:</p>
          <ul className="mt-1">
            {similar.map((s) => (
              <li key={s.id}>
                <Link href={`/community/${s.id}`} target="_blank" className="inline-flex min-h-11 items-center font-semibold text-brand-700 underline underline-offset-4 md:min-h-8 dark:text-brand-300">
                  {s.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      <label className="block">
        <span className="mb-1 block text-sm font-bold">נושא</span>
        <select
          required
          value={tag}
          onChange={(e) => {
            setTag(e.target.value);
            w.keep();
          }}
          className={cn(field, "w-full sm:w-64")}
        >
          <option value="" disabled>
            בחירת נושא
          </option>
          {Object.entries(COMMUNITY_TAGS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <div>
        <p className="mb-1 text-sm font-bold">השאלה או הנושא לדיון</p>
        <Editor
          label="השאלה או הנושא לדיון"
          placeholder="מה ניסיתם? אילו נתונים יש לכם? איפה נתקעתם?"
          threadId={null}
          readOnly={w.busy}
          {...editor}
          onReady={(e) => {
            editor.onReady(e);
            // the rest of the draft, now that the page is in the browser
            if (draft?.title && !firstTitle) setTitle(draft.title);
            if (draft?.tag && !firstTag) setTag(draft.tag);
          }}
          onSubmit={send}
        />
      </div>
      {!me.named && <NameField value={w.name} onChange={w.setName} error={w.error?.reason === "name" ? w.error.error : undefined} />}
      <Notes w={w} />
      <Button type="submit" disabled={w.busy || w.empty} className="min-h-11 px-6! max-sm:w-full">
        {w.busy ? "מפרסם…" : "פרסום הדיון"}
      </Button>
      <div className={meta}>
        <WritingAs me={me} />
        {rules}
        <span>כשמישהו יענה תקבלו התראה כאן באתר, לא במייל.</span>
      </div>
    </form>
  );
}
