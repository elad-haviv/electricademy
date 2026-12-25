"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { JSONContent } from "@tiptap/core";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { ArrowDown, ArrowUp, Bold, Eraser, Image as ImageIcon, Info, Italic, Link2, List, ListOrdered, Minus, MoreHorizontal, Redo2, Table2, Undo2 } from "lucide-react";
import { cn } from "@electricademy/ui";
import { Modal } from "@/components/Modal";
import { saveBody, undoLast } from "@/lib/edits/actions";
import { editKey } from "@/lib/edits/keys";
import type { DocNode } from "@/lib/edits/mdx";
import { clearBackup, readBackup, writeBackup, type Backup } from "./backup";
import { BlockKeys, CalloutNode, Chip, EditorContext, Locked, MediaNode, moveBlock } from "./editorNodes";
import { MediaPicker, type MediaAttrs } from "./MediaPicker";
import { NoteDialog } from "./NoteDialog";
import { call, iconButtonClass, ManageButton, manageButtonClass, manageField, StatusLine, type Message } from "./ui";

export interface BodyEditorProps {
  kind: "lesson" | "article";
  id: string;
  href: string;
  doc: DocNode;
  rendered: Record<string, ReactNode>;
  names: Record<string, string>;
  revision: number;
  isDraft: boolean;
}

const align = { align: { default: null as string | null } };
const EXTENSIONS = [
  StarterKit.configure({
    heading: { levels: [2, 3, 4] },
    codeBlock: false,
    underline: false,
    link: { openOnClick: false, autolink: false, defaultProtocol: "https", protocols: ["mailto", "tel"] },
  }),
  Table.configure({ resizable: false }),
  TableRow,
  TableHeader.extend({ addAttributes() { return { ...this.parent?.(), ...align }; } }),
  TableCell.extend({ addAttributes() { return { ...this.parent?.(), ...align }; } }),
  Locked,
  Chip,
  MediaNode,
  CalloutNode,
];

/** Word, Google Docs and other sites: the words and their structure come in, their looks stay out. */
function cleanPaste(html: string): { html: string; images: number } {
  const page = new DOMParser().parseFromString(html, "text/html");
  const images = page.querySelectorAll("img").length;
  page.querySelectorAll("img,style,script,meta,link").forEach((el) => el.remove());
  page.querySelectorAll("[colspan],[rowspan]").forEach((el) => {
    el.removeAttribute("colspan");
    el.removeAttribute("rowspan");
  });
  const rename = (from: string, to: string) =>
    page.querySelectorAll(from).forEach((el) => {
      const next = page.createElement(to);
      next.append(...el.childNodes);
      el.replaceWith(next);
    });
  rename("h1", "h2");
  rename("h5,h6", "h4");
  return { html: page.body.innerHTML, images };
}

const textOf = (n: JSONContent): string => (n.text ?? "") + (n.content ?? []).map(textOf).join(" ");
/** The numbers that are in one text more than in the other. */
function numberChanges(before: JSONContent, after: JSONContent): { gone: string[]; added: string[] } {
  const numbers = (n: JSONContent) => textOf(n).match(/\d+(?:[.,/]\d+)*/g) ?? [];
  const without = (a: string[], b: string[]) => {
    const left = [...b];
    return a.filter((x) => {
      const i = left.indexOf(x);
      if (i >= 0) left.splice(i, 1);
      return i < 0;
    });
  };
  const [a, b] = [numbers(before), numbers(after)];
  return { gone: without(a, b), added: without(b, a) };
}

const time = (ms: number) => new Date(ms).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" });

export function BodyEditor({ kind, id, href, doc, rendered, names, revision: firstRevision, isDraft }: BodyEditorProps) {
  const router = useRouter();
  const backupId = `${kind}:${id}`;
  const revision = useRef(firstRevision);
  /** The text on the site, to tell which numbers a save would change. */
  const saved = useRef<JSONContent | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState(isDraft);
  const [message, setMessage] = useState<Message | null>(null);
  const [found, setFound] = useState<Backup | null>(() => readBackup(backupId));
  const [asking, setAsking] = useState<"leave" | { gone: string[]; added: string[] } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [media, setMedia] = useState<{ pos: number; attrs: MediaAttrs } | "new" | null>(null);
  const saveDraft = useRef(() => {});
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const keys = useMemo(() => BlockKeys.configure({ onSave: () => saveDraft.current() }), []);
  const editor = useEditor({
    extensions: [...EXTENSIONS, keys],
    content: doc as JSONContent,
    immediatelyRender: true,
    editorProps: {
      attributes: {
        class: "prose-content min-h-60 outline-none",
        dir: "rtl",
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": kind === "lesson" ? "עריכת גוף השיעור" : "עריכת גוף המאמר",
      },
      transformPastedHTML: (html) => {
        const clean = cleanPaste(html);
        if (clean.images) setMessage({ text: `${clean.images === 1 ? "תמונה אחת לא הודבקה" : `${clean.images} תמונות לא הודבקו`}. אפשר להוסיף אותן דרך "מדיה".` });
        return clean.html;
      },
    },
    onUpdate: ({ editor: e }) => {
      setDirty(true);
      setMessage(null);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => writeBackup(backupId, e.getJSON()), 600);
    },
  });

  useEffect(() => {
    saved.current ??= editor.getJSON();
  }, [editor]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function save(mode: "publish" | "draft", sure = false) {
    if (busy) return;
    // plain objects: ProseMirror's attributes have no prototype, and those do not pass to a server action
    const now = JSON.parse(JSON.stringify(editor.getJSON())) as JSONContent;
    if (mode === "publish" && !sure && saved.current) {
      const changes = numberChanges(saved.current, now);
      if (changes.gone.length || changes.added.length) return setAsking(changes);
    }
    setAsking(null);
    setBusy(true);
    setMessage({ text: "שומר..." });
    // straight to the browser first: whatever happens next, the text is kept
    writeBackup(backupId, now);
    const r = await call(() => saveBody({ kind, id, doc: now, revision: revision.current, mode }));
    setBusy(false);
    if (!r.ok) {
      return setMessage({
        text: r.error,
        error: true,
        action:
          r.reason === "signed-out" ? (
            <a href="/login" target="_blank" rel="noopener" className="underline">
              התחברות בלשונית חדשה
            </a>
          ) : r.reason === "stale" ? (
            <button type="button" className="min-h-11 underline" onClick={() => window.location.reload()}>
              רענון. הטקסט שלך יחכה כאן
            </button>
          ) : (
            <button type="button" className="min-h-11 underline" onClick={() => save(mode, true)}>
              ניסיון נוסף
            </button>
          ),
      });
    }
    revision.current = r.revision;
    // typed while it was being saved
    const more = JSON.stringify(editor.getJSON()) !== JSON.stringify(now);
    clearTimeout(timer.current);
    if (more) writeBackup(backupId, editor.getJSON());
    else clearBackup(backupId);
    setDirty(more);
    setDraft(mode === "draft");
    if (mode === "publish") saved.current = now;
    setMessage(
      mode === "draft"
        ? { text: `נשמר כטיוטה ב-${time(Date.now())}. באתר עוד לא השתנה דבר.` }
        : {
            text: `נשמר באתר ב-${time(Date.now())}.`,
            action: (
              <button
                type="button"
                className="min-h-11 underline"
                onClick={async () => {
                  const back = await call(() => undoLast(editKey(kind, id, "body"), r.revision));
                  if (back.ok) window.location.reload();
                  else setMessage({ text: back.error, error: true });
                }}
              >
                החזרת הנוסח הקודם
              </button>
            ),
          },
    );
  }
  useEffect(() => {
    saveDraft.current = () => void save("draft");
  });

  const leave = () => {
    clearTimeout(timer.current);
    router.push(href);
  };
  const onMedia = useCallback((pos: number, attrs: Record<string, unknown>) => setMedia({ pos, attrs: attrs as unknown as MediaAttrs }), []);
  const context = useMemo(() => ({ rendered, names, onNote: setNote, onMedia }), [rendered, names, onMedia]);

  return (
    <EditorContext.Provider value={context}>
      <div className="space-y-4">
        {found && (
          <div role="status" className="flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 p-3 text-sm font-semibold ring-1 ring-amber-300 dark:bg-amber-950 dark:ring-amber-700">
            נמצאו במכשיר הזה שינויים שלא נשמרו, מ-{new Date(found.at).toLocaleString("he-IL", { dateStyle: "short", timeStyle: "short" })}.
            <ManageButton
              onClick={() => {
                editor.commands.setContent(found.doc, { emitUpdate: true });
                setFound(null);
              }}
            >
              המשך עריכה
            </ManageButton>
            <ManageButton
              look="quiet"
              onClick={() => {
                clearBackup(backupId);
                setFound(null);
              }}
            >
              מחיקת השינויים
            </ManageButton>
          </div>
        )}
        {draft && <p className="text-sm font-semibold text-violet-800 dark:text-violet-200">זאת טיוטה. מבקרים רואים את הנוסח הקודם עד &quot;שמירה באתר&quot;.</p>}
        <Toolbar editor={editor} onMedia={() => setMedia("new")} />
        <EditorContent editor={editor} />
        {Object.keys(names).length > 0 && (
        <p className="text-sm text-slate-600 dark:text-slate-400">
          שאלות, חישובים, ציטוטים מהתקנות וסימולטורים נעולים: אפשר להזיז אותם, למחוק אותם או להשאיר עליהם הערה ל-Claude.
        </p>
        )}
      </div>

      <div
        role="region"
        aria-label="שמירה"
        data-edit-bar
        className="fixed inset-x-0 bottom-0 z-[35] border-t border-violet-300 bg-white px-3 py-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] shadow-lg dark:border-violet-700 dark:bg-slate-900"
      >
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-2">
          {asking === "leave" ? (
            <>
              <span className="me-auto text-sm font-bold">לצאת בלי לשמור?</span>
              <ManageButton data-autofocus onClick={() => setAsking(null)}>
                המשך עריכה
              </ManageButton>
              <ManageButton
                look="quiet"
                onClick={() => {
                  clearBackup(backupId);
                  setDirty(false);
                  leave();
                }}
              >
                יציאה בלי שמירה
              </ManageButton>
            </>
          ) : asking ? (
            <>
              <span role="alert" className="me-auto text-sm font-bold">
                השתנו מספרים בטקסט.{" "}
                {asking.gone.length > 0 && (
                  <>
                    ירדו: <bdi>{asking.gone.slice(0, 12).join(", ")}</bdi>.{" "}
                  </>
                )}
                {asking.added.length > 0 && (
                  <>
                    נוספו: <bdi>{asking.added.slice(0, 12).join(", ")}</bdi>.
                  </>
                )}
              </span>
              <ManageButton look="solid" onClick={() => save("publish", true)}>
                כן, לשמור באתר
              </ManageButton>
              <ManageButton onClick={() => setAsking(null)}>חזרה לעריכה</ManageButton>
            </>
          ) : (
            <>
              <StatusLine className="me-auto" message={message ?? (dirty ? { text: "יש שינויים שלא נשמרו" } : null)} />
              <ManageButton look="quiet" className="px-2!" onClick={() => (dirty ? setAsking("leave") : leave())}>
                {dirty ? "ביטול" : "סיום"}
              </ManageButton>
              <ManageButton className="px-3!" disabled={busy || !dirty} onClick={() => save("draft")}>
                שמירה כטיוטה
              </ManageButton>
              <ManageButton look="solid" className="px-3!" disabled={busy || (!dirty && !draft)} onClick={() => save("publish")}>
                שמירה באתר
              </ManageButton>
            </>
          )}
        </div>
      </div>

      {note !== null && <NoteDialog path={href} excerpt={note} onClose={() => setNote(null)} />}
      {media && (
        <MediaPicker
          details
          edit={media === "new" ? undefined : media.attrs}
          onClose={() => setMedia(null)}
          onPick={(attrs) => {
            if (media === "new") editor.chain().focus().insertContent({ type: "media", attrs }).run();
            else editor.chain().focus().setNodeSelection(media.pos).updateAttributes("media", attrs).run();
            setMedia(null);
          }}
        />
      )}
    </EditorContext.Provider>
  );
}

/* ───────────── Toolbar ───────────── */

/** Height of a phone's on-screen keyboard, 0 when it is closed. What is fixed to the bottom would hide behind it. */
function useKeyboard(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    const measure = () => {
      const hidden = window.innerHeight - view.height - view.offsetTop;
      setHeight(view.scale === 1 && hidden > 120 ? Math.round(hidden) : 0);
    };
    view.addEventListener("resize", measure);
    view.addEventListener("scroll", measure);
    return () => {
      view.removeEventListener("resize", measure);
      view.removeEventListener("scroll", measure);
    };
  }, []);
  return height;
}

function Tool({ label, on, disabled, onClick, className, children }: { label: string; on?: boolean; disabled?: boolean; onClick: () => void; className?: string; children: ReactNode }) {
  return (
    <button
      type="button"
      tabIndex={-1}
      data-tool
      aria-label={label}
      title={label}
      aria-pressed={on}
      disabled={disabled}
      // the text keeps its selection, and a phone its keyboard
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(iconButtonClass, "max-md:w-10", on && "bg-violet-700 text-white hover:bg-violet-800 dark:bg-violet-300 dark:text-slate-950", className)}
    >
      {children}
    </button>
  );
}

function Toolbar({ editor, onMedia }: { editor: Editor; onMedia: () => void }) {
  const [more, setMore] = useState(false);
  const [linking, setLinking] = useState(false);
  const bar = useRef<HTMLDivElement>(null);
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      link: e.isActive("link"),
      bullets: e.isActive("bulletList"),
      numbers: e.isActive("orderedList"),
      table: e.isActive("table"),
      style: e.isActive("blockquote") ? "quote" : ([2, 3, 4].find((level) => e.isActive("heading", { level }))?.toString() ?? "p"),
      undo: e.can().undo(),
      redo: e.can().redo(),
    }),
  });
  const chain = () => editor.chain().focus();
  const icon = "size-5";

  // the whole bar is one stop of the Tab key, and the arrows walk in it
  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") return void editor.commands.focus();
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key) || (e.target as HTMLElement).tagName === "SELECT") return;
    const tools = [...bar.current!.querySelectorAll<HTMLElement>("[data-tool]:not(:disabled)")].filter((t) => t.getClientRects().length);
    const at = tools.indexOf(document.activeElement as HTMLElement);
    const next = e.key === "Home" ? 0 : e.key === "End" ? tools.length - 1 : (at + (e.key === "ArrowLeft" ? 1 : -1) + tools.length) % tools.length;
    e.preventDefault();
    tools[next]?.focus();
  }

  function setStyle(value: string) {
    if (value === "quote") return void chain().toggleBlockquote().run();
    const c = chain();
    if (s.style === "quote") c.lift("blockquote");
    if (value === "p") c.setParagraph().run();
    else c.setHeading({ level: Number(value) as 2 | 3 | 4 }).run();
  }

  const keyboard = useKeyboard();

  // on a phone these are behind "עוד"
  const wide = more ? undefined : "max-md:hidden";
  return (
    <div
      ref={bar}
      role="toolbar"
      aria-label="עיצוב הטקסט"
      onKeyDown={onKeyDown}
      style={keyboard ? { bottom: keyboard } : undefined}
      className={cn(
        "flex items-center gap-0.5 bg-white p-1 shadow-md ring-1 ring-violet-300 dark:bg-slate-900 dark:ring-violet-700",
        keyboard ? "fixed inset-x-0 z-40 overflow-x-auto" : "sticky top-16 z-20 flex-wrap rounded-xl",
        keyboard > 0 && more && "flex-wrap",
      )}
    >
      <Tool label="ביטול פעולה" disabled={!s.undo} onClick={() => chain().undo().run()}>
        <Redo2 className={icon} aria-hidden />
      </Tool>
      <Tool label="ביצוע מחדש" disabled={!s.redo} onClick={() => chain().redo().run()} className={wide}>
        <Undo2 className={icon} aria-hidden />
      </Tool>
      <select aria-label="סגנון הפסקה" value={s.style} onChange={(e) => setStyle(e.target.value)} className="h-11 rounded-lg bg-transparent px-1 text-sm font-bold max-md:w-24 dark:bg-slate-900">
        <option value="p">פסקה</option>
        <option value="2">כותרת 2</option>
        <option value="3">כותרת 3</option>
        <option value="4">כותרת 4</option>
        <option value="quote">ציטוט</option>
      </select>
      <Tool label="מודגש" on={s.bold} onClick={() => chain().toggleBold().run()}>
        <Bold className={icon} aria-hidden />
      </Tool>
      <Tool label="נטוי" on={s.italic} onClick={() => chain().toggleItalic().run()} className={wide}>
        <Italic className={icon} aria-hidden />
      </Tool>
      <Tool label="קישור" on={s.link} onClick={() => setLinking(true)}>
        <Link2 className={icon} aria-hidden />
      </Tool>
      <Tool label="רשימת תבליטים" on={s.bullets} onClick={() => chain().toggleBulletList().run()}>
        <List className={cn(icon, "-scale-x-100")} aria-hidden />
      </Tool>
      <Tool label="רשימה ממוספרת" on={s.numbers} onClick={() => chain().toggleOrderedList().run()} className={wide}>
        <ListOrdered className={cn(icon, "-scale-x-100")} aria-hidden />
      </Tool>
      <Tool label="הוספת מדיה" onClick={onMedia}>
        <ImageIcon className={icon} aria-hidden />
      </Tool>
      <Tool label="הוספת טבלה" disabled={s.table} onClick={() => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} className={wide}>
        <Table2 className={icon} aria-hidden />
      </Tool>
      <Tool label="הוספת תיבת הערה" onClick={() => chain().insertContent({ type: "callout", attrs: { type: "note" }, content: [{ type: "paragraph" }] }).run()} className={wide}>
        <Info className={icon} aria-hidden />
      </Tool>
      <Tool label="קו חוצה" onClick={() => chain().setHorizontalRule().run()} className={wide}>
        <Minus className={icon} aria-hidden />
      </Tool>
      <Tool label="הזזת הבלוק למעלה" onClick={() => moveBlock(editor, -1)} className={wide}>
        <ArrowUp className={icon} aria-hidden />
      </Tool>
      <Tool label="הזזת הבלוק למטה" onClick={() => moveBlock(editor, 1)} className={wide}>
        <ArrowDown className={icon} aria-hidden />
      </Tool>
      <Tool label="ניקוי עיצוב" onClick={() => chain().unsetAllMarks().run()} className={wide}>
        <Eraser className={icon} aria-hidden />
      </Tool>
      <Tool label="עוד" on={more} onClick={() => setMore(!more)} className="md:hidden">
        <MoreHorizontal className={icon} aria-hidden />
      </Tool>
      {s.table && (
        <div role="group" aria-label="טבלה" className="flex w-full flex-wrap gap-1 border-t border-slate-200 pt-1 dark:border-slate-700">
          {(
            [
              ["הוספת שורה", () => chain().addRowAfter().run()],
              ["הוספת עמודה", () => chain().addColumnAfter().run()],
              ["מחיקת שורה", () => chain().deleteRow().run()],
              ["מחיקת עמודה", () => chain().deleteColumn().run()],
              ["מחיקת הטבלה", () => chain().deleteTable().run()],
            ] as const
          ).map(([label, run]) => (
            <ManageButton key={label} look="quiet" className="px-2!" onMouseDown={(e) => e.preventDefault()} onClick={run}>
              {label}
            </ManageButton>
          ))}
        </div>
      )}
      {linking && <LinkDialog editor={editor} onClose={() => setLinking(false)} />}
    </div>
  );
}

const completeHref = (typed: string) => {
  const t = typed.trim();
  if (/^(https?:|mailto:|tel:|\/|#)/i.test(t)) return t;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) return `mailto:${t}`;
  return `https://${t}`;
};

function LinkDialog({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const current = String(editor.getAttributes("link").href ?? "");
  const [href, setHref] = useState(current);
  const [error, setError] = useState("");
  const { empty, from, to } = editor.state.selection;
  const needsText = empty && !current;
  const [text, setText] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    e.stopPropagation();
    const full = completeHref(href);
    if (!/^(https?:\/\/[^\s/]+\.[^\s]+|mailto:\S+@\S+|tel:[+\d-]+|\/(?!\/)\S*|#\S+)$/i.test(full)) return setError("הכתובת לא תקינה. דוגמה: https://example.com");
    const chain = editor.chain().focus();
    if (needsText) chain.insertContent({ type: "text", text: text.trim() || full, marks: [{ type: "link", attrs: { href: full } }] }).run();
    else chain.setTextSelection({ from, to }).extendMarkRange("link").setLink({ href: full }).run();
    onClose();
  }

  return (
    <Modal title="קישור" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4 px-5 pb-5">
        {needsText && (
          <label className="block space-y-1.5 text-sm font-bold">
            טקסט הקישור
            <input data-autofocus value={text} onChange={(e) => setText(e.target.value)} className={manageField} />
          </label>
        )}
        <label className="block space-y-1.5 text-sm font-bold">
          כתובת, או עמוד באתר שמתחיל ב-/
          <input data-autofocus={needsText ? undefined : true} dir="ltr" value={href} onChange={(e) => setHref(e.target.value)} placeholder="https://example.com" className={manageField} />
        </label>
        {error && <StatusLine message={{ text: error, error: true }} />}
        <div className="flex flex-wrap gap-2">
          <button type="submit" className={manageButtonClass("solid")} disabled={!href.trim()}>
            {current ? "עדכון" : "הוספת קישור"}
          </button>
          {current && (
            <ManageButton
              onClick={() => {
                editor.chain().focus().extendMarkRange("link").unsetLink().run();
                onClose();
              }}
            >
              הסרת הקישור
            </ManageButton>
          )}
        </div>
      </form>
    </Modal>
  );
}
