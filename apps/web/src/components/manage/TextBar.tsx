"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronUp } from "lucide-react";
import { cn } from "@electricademy/ui";
import { dropEdit, getItemInfo, keepMine, saveField, saveNamed, undoLast, type Result } from "@/lib/edits/actions";
import { isNamed, parseKey } from "@/lib/edits/keys";
import { clearNotice, dropTexts, focusText, inlineStore, notify, restoreTexts, savedRevision, textChangedElsewhere, textSaved, type Notice, type PendingText } from "./inlineStore";
import { call, ManageButton, StatusLine, useAction, type Message } from "./ui";
import { useKeyboard } from "./useKeyboard";

const count = (n: number) => (n === 1 ? "טקסט אחד" : `${n} טקסטים`);

/** The unsaved texts live as long as the tab does. */
export function useUnsavedWarning() {
  const dirty = useSyncExternalStore(inlineStore.subscribe, () => inlineStore.get().pending.size > 0, () => false);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
}

/** A saved text, for undo. */
interface Done {
  key: string;
  revision: number;
  draft: string | null;
  /** For a text that is put back by renaming it again (isNamed). */
  from: string;
  text: string;
}

/**
 * Saves the short texts that were typed over in place, all together. There only while there is something to say.
 */
export function TextBar({ pathname }: { pathname: string }) {
  const router = useRouter();
  const { pending, focused, notice } = useSyncExternalStore(inlineStore.subscribe, inlineStore.get, inlineStore.getOnServer);
  const { busy: acting, message: said, setMessage, act } = useAction();
  async function undoNotice(run: NonNullable<Notice["undo"]>) {
    if (!(await act(run, "בוטל."))) return;
    notify(null);
    router.refresh();
  }

  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const keyboard = useKeyboard();
  const busy = acting || saving;
  // what was done from the page, and what the bar itself did: the one must not hide the other, or its undo
  const messages: Message[] = [];
  if (notice?.path === pathname) {
    messages.push({ text: notice.text, error: notice.error, action: notice.undo && <BarLink onClick={() => !busy && undoNotice(notice.undo!)}>ביטול</BarLink> });
  }
  const texts = [...pending.values()];
  const dirty = texts.length > 0;
  if (said && (!dirty || said.error)) messages.push(said);

  // on another page the last message says nothing any more; a save that is still running goes on
  const [page, setPage] = useState(pathname);
  if (page !== pathname) {
    setPage(pathname);
    setOpen(false);
    setMessage(null);
  }

  // something new was done: an older message goes, unless it still offers something
  const [told, setTold] = useState(notice);
  if (told !== notice) {
    setTold(notice);
    if (notice && said && !said.action) setMessage(null);
  }

  /** Saves one after the other. What fails stays typed, with the reason. */
  async function save(mode: "publish" | "draft") {
    setSaving(true);
    setMessage(null);
    clearNotice();
    await saveAll(mode);
    setSaving(false);
  }
  async function saveAll(mode: "publish" | "draft") {
    const done: Done[] = [];
    for (const { key } of texts) {
      // as it is by now: typing goes on while the ones before it are saved
      const t = inlineStore.get().pending.get(key);
      if (!t) continue;
      const r = await call(() => (isNamed(t.key) ? saveNamed({ key: t.key, name: t.from, text: t.text }) : saveField({ key: t.key, value: t.text, revision: t.revision, mode })));
      if (r.ok) {
        textSaved(key, r.revision, t.text);
        done.push({ key, revision: r.revision, draft: mode === "publish" ? t.draft : null, from: t.from, text: t.text });
        continue;
      }
      if (r.reason === "stale" && (await showTheirs(t))) {
        setMessage({ text: "הטקסט נשמר בינתיים ממקום אחר. שמירה נוספת תחליף אותו בנוסח שלך.", error: true });
        setOpen(true);
        return;
      }
      setMessage({ text: `${t.label}: ${r.error}`, error: true, action: r.reason === "signed-out" ? <LoginLink /> : undefined });
      return;
    }
    setOpen(false);
    setMessage({
      text: mode === "draft" ? "נשמר כטיוטה. באתר עוד לא השתנה דבר." : `${done.length === 1 ? "הטקסט נשמר" : `${count(done.length)} נשמרו`}.`,
      action: <BarLink onClick={() => undo(done)}>ביטול</BarLink>,
    });
  }

  async function showTheirs(t: PendingText): Promise<boolean> {
    const key = parseKey(t.key);
    const r = key && (await call(() => getItemInfo(key.kind, key.id)));
    const now = r?.ok ? r.info.fields.find((f) => f.field === key?.field) : undefined;
    if (now) textChangedElsewhere(t.key, { live: now.value, draft: now.draft, revision: now.revision });
    return Boolean(now);
  }

  async function undo(done: Done[]) {
    for (const d of done) {
      const r = await act(() => (isNamed(d.key) ? saveNamed({ key: d.key, name: d.text, text: d.from }) : undoLast(d.key, d.revision)), "הנוסח הקודם חזר.");
      if (!r) return;
      textSaved(d.key, r.revision);
      if (d.draft === null) continue;
      const again = await act(() => saveField({ key: d.key, value: d.draft, revision: r.revision, mode: "draft" }), "הנוסח הקודם חזר, וגם הטיוטה.");
      if (!again) return;
      textSaved(d.key, again.revision);
    }
    router.refresh();
  }

  /** An action on the text the cursor is in. */
  async function onText(run: () => Promise<Result<{ revision: number }>>, text: string) {
    const id = focused!.id;
    clearNotice();
    const r = await act(run, text);
    if (!r) return;
    textSaved(id, r.revision);
    focusText(null);
    (document.activeElement as HTMLElement | null)?.blur();
    // a text that went back to what the page already had is not in the answer of the action
    router.refresh();
  }

  function cancel() {
    const dropped = new Map(pending);
    dropTexts(dropped.keys());
    clearNotice();
    setOpen(false);
    setMessage({
      text: "השינויים בוטלו.",
      action: (
        <BarLink
          onClick={() => {
            restoreTexts(dropped);
            setMessage(null);
          }}
        >
          החזרה
        </BarLink>
      ),
    });
  }

  // the newest version of save, for the listener that is set once
  const latest = useRef(() => {});
  useEffect(() => {
    latest.current = () => {
      if (dirty && !busy) void save("publish");
    };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && (e.target as Element | null)?.closest?.("[data-inline-text]")) latest.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const f = focused;
  const choices = !dirty && f && f.revision >= savedRevision(f.id) && (f.hasDraft || f.state === "conflict" || f.state === "active");
  if (!dirty && !choices && messages.length === 0) return null;

  let content: ReactNode;
  if (dirty) {
    const more = (
      <>
        {/* a heading or a category has no draft of its own */}
        {!texts.some((t) => isNamed(t.key)) && (
          <ManageButton disabled={busy} onClick={() => save("draft")}>
            שמירה כטיוטה
          </ManageButton>
        )}
        <ManageButton look="quiet" className="px-2!" disabled={busy} onClick={cancel}>
          {texts.length === 1 ? "ביטול השינוי" : "ביטול כל השינויים"}
        </ManageButton>
      </>
    );
    content = (
      <>
        {open && (
          <div id="pending-texts" className="max-h-[40dvh] space-y-3 overflow-y-auto border-b border-slate-200 py-2 dark:border-slate-700">
            <ul className="space-y-3">
              {texts.map((t) => (
                <li key={t.key} className="flex flex-wrap items-start justify-between gap-x-4">
                  <div className="min-w-0 flex-1 basis-60 text-sm leading-6">
                    <Link href={t.path} className="font-bold underline underline-offset-4">
                      {t.label}
                    </Link>
                    <p>{t.text.trim() || "(ריק)"}</p>
                    {t.theirs !== undefined && (
                      <p className="font-semibold text-rose-700 dark:text-rose-300">{t.theirs}</p>
                    )}
                  </div>
                  <ManageButton look="quiet" className="px-2!" disabled={busy} aria-label={`ביטול השינוי: ${t.label}`} onClick={() => dropTexts([t.key])}>
                    ביטול
                  </ManageButton>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center gap-2 sm:hidden">{more}</div>
          </div>
        )}
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={open ? "pending-texts" : undefined}
            onClick={() => setOpen(!open)}
            className="me-auto inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-start text-sm font-bold hover:bg-violet-50 dark:hover:bg-violet-950"
          >
            <ChevronUp className={cn("size-4 shrink-0 transition", open && "rotate-180")} aria-hidden />
            {texts.length === 1 ? "טקסט אחד עוד לא נשמר" : `${texts.length} טקסטים עוד לא נשמרו`}
          </button>
          <div className="hidden items-center gap-2 sm:flex">{more}</div>
          <ManageButton look="solid" disabled={busy} onClick={() => save("publish")}>
            {busy ? "שומר..." : "שמירה באתר"}
          </ManageButton>
        </div>
      </>
    );
  } else if (choices) {
    content = (
      <div className="space-y-1">
        {f.state === "conflict" && <p className="text-sm leading-6">הטקסט השתנה גם בקוד האתר. הנוסח החדש שם: {f.base}</p>}
        <div className="flex flex-wrap items-center gap-2">
          {f.hasDraft && (
            <>
              <ManageButton look="solid" disabled={busy} onClick={() => onText(() => saveField({ key: f.id, value: f.start, revision: f.revision, mode: "publish" }), "הטיוטה עלתה לאתר.")}>
                העלאת הטיוטה לאתר
              </ManageButton>
              <ManageButton disabled={busy} onClick={() => onText(() => dropEdit(f.id, "discard", f.revision), "הטיוטה נמחקה.")}>
                מחיקת הטיוטה
              </ManageButton>
            </>
          )}
          {f.state === "conflict" && (
            <ManageButton disabled={busy} onClick={() => onText(() => keepMine(f.id, f.revision), "הנוסח שלך נשאר באתר.")}>
              להשאיר את שלי
            </ManageButton>
          )}
          {(f.state === "conflict" || f.state === "active") && (
            <ManageButton look={f.state === "conflict" ? "outline" : "quiet"} disabled={busy} onClick={() => onText(() => dropEdit(f.id, "reset", f.revision), "חזרנו לנוסח שבקוד האתר.")}>
              {f.state === "conflict" ? "לעבור לנוסח החדש" : "חזרה לנוסח המקורי"}
            </ManageButton>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-label="שמירת טקסטים"
      data-edit-bar
      // a click here leaves the cursor in the text, and a phone's keyboard open
      onMouseDown={(e) => e.preventDefault()}
      onBlur={(e) => {
        const to = e.relatedTarget as Element | null;
        if (!to?.closest("[data-edit-bar], [data-inline-text]")) focusText(null);
      }}
      style={{ bottom: keyboard }}
      className="fixed inset-x-0 z-[35] border-t border-violet-300 bg-white px-3 py-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] text-slate-900 shadow-lg dark:border-violet-700 dark:bg-slate-900 dark:text-slate-100"
    >
      <div className="mx-auto max-w-3xl">
        {messages.length > 0 && (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              {messages.map((m, i) => (
                <StatusLine key={i} message={m} />
              ))}
            </div>
            <ManageButton
              look="quiet"
              className="px-2!"
              onClick={() => {
                setMessage(null);
                notify(null);
              }}
            >
              סגירה
            </ManageButton>
          </div>
        )}
        {content}
      </div>
    </div>
  );
}

function BarLink({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="min-h-11 px-2 text-violet-800 underline dark:text-violet-200">
      {children}
    </button>
  );
}

const LoginLink = () => (
  <a href="/login" target="_blank" rel="noopener" className="underline">
    התחברות בלשונית חדשה
  </a>
);
