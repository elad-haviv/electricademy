"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { JSONContent } from "@tiptap/core";
import { NodeSelection, TextSelection } from "@tiptap/pm/state";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { ArrowDown, ArrowUp, Bold, Eraser, Image as ImageIcon, Info, Italic, Link2, List, ListOrdered, Minus, MoreHorizontal, Redo2, Scale, Sigma, Table2, Undo2 } from "lucide-react";
import { cn } from "@electricademy/ui";
import { Modal } from "@/components/Modal";
import { saveBody, undoLast } from "@/lib/edits/actions";
import { editKey } from "@/lib/edits/keys";
import type { QuoteAttrs } from "@/lib/edits/law";
import type { DocNode } from "@/lib/edits/mdx";
import type { Opened } from "@/lib/edits/open";
import { tableOptions, type TableOption } from "@/lib/edits/table";
import { clearBackup, openBackups, sameText, writeBackup, type OldBackup } from "./backup";
import { cleanPaste } from "./cleanPaste";
import { EditorContext } from "./editorContext";
import { BlockKeys, blockName, CalloutNode, Chip, Locked, MediaNode, moveBlock } from "./editorNodes";
import { ItemButton } from "./ItemButton";
import { canStandAlone, MathBlock, MathInline, putMath } from "./mathNodes";
import { MathPanel, type MathPanelProps } from "./MathPanel";
import { useKeyboard } from "./useKeyboard";
import { MediaPicker, type MediaAttrs } from "./MediaPicker";
import { NoteDialog } from "./NoteDialog";
import { QuoteNode } from "./quoteNode";
import { QuotePicker } from "./QuotePicker";
import { cellsChosen, changeColumns, evenWidths, joinCells, stepWidth, TABLE_EXTENSIONS, toggleOption } from "./tableNode";
import { call, iconButtonClass, ManageButton, manageButtonClass, manageField, StatusLine, type Message } from "./ui";

export interface BodyEditorProps {
  kind: "lesson" | "article";
  id: string;
  href: string;
  title: string;
  isPublic: boolean;
  doc: DocNode;
  /** The repository's text that the document came from. */
  base: string;
  rendered: Record<string, ReactNode>;
  names: Record<string, string>;
  open: Record<string, Opened>;
  laws: Record<string, string>;
  revision: number;
  isDraft: boolean;
}

const EXTENSIONS = [
  StarterKit.configure({
    heading: { levels: [2, 3, 4] },
    codeBlock: false,
    underline: false,
    link: { openOnClick: false, autolink: false, defaultProtocol: "https", protocols: ["mailto", "tel"] },
  }),
  ...TABLE_EXTENSIONS,
  MathInline,
  MathBlock,
  QuoteNode,
  Locked,
  Chip,
  MediaNode,
  CalloutNode,
];

const textOf = (n: JSONContent): string => (n.text ?? String(n.attrs?.tex ?? "")) + (n.content ?? []).map(textOf).join(" ");
interface Changes {
  gone: string[];
  added: string[];
  /** Locked pieces and media that are no longer there. */
  blocks: string[];
}

function without(a: string[], b: string[]): string[] {
  const left = [...b];
  return a.filter((x) => {
    const i = left.indexOf(x);
    if (i >= 0) left.splice(i, 1);
    return i < 0;
  });
}

const all = (n: JSONContent): JSONContent[] => [n, ...(n.content ?? []).flatMap(all)];

/** What a save would change that is easy to miss: numbers, and pieces that cannot be typed back. */
function compare(old: JSONContent, after: JSONContent, names: Record<string, string>, open: Record<string, Opened>): Changes {
  const refs = new Set(all(after).map((n) => n.attrs?.ref));
  // a piece that was opened is there still, as ordinary content
  const opened = (n: JSONContent): JSONContent => ({ ...n, content: n.content?.flatMap((c) => (c.type === "locked" && !refs.has(c.attrs?.ref) && open[c.attrs?.ref]?.blocks) || [opened(c)]) as JSONContent[] });
  const before = opened(old);
  const numbers = (n: JSONContent) => textOf(n).match(/\d+(?:[.,/]\d+)*/g) ?? [];
  const pieces = (n: JSONContent): string[] => [
    ...(n.type === "locked" || n.type === "chip" ? [String(n.attrs?.ref)] : n.type === "media" ? [String(n.attrs?.src)] : []),
    ...(n.content ?? []).flatMap(pieces),
  ];
  const count = new Map<string, number>();
  for (const ref of without(pieces(before), pieces(after))) {
    const name = ref.startsWith("/") ? "קובץ מדיה" : blockName(names[ref]);
    count.set(name, (count.get(name) ?? 0) + 1);
  }
  // one that was changed is still there, so these are only counted
  for (const [name, types] of [["נוסחה", ["mathInline", "mathBlock"]], ["ציטוט מהתקנות", ["regQuote"]]] as const) {
    const many = (n: JSONContent) => all(n).filter((x) => (types as readonly string[]).includes(x.type ?? "")).length;
    if (many(before) > many(after)) count.set(name, many(before) - many(after));
  }
  const [a, b] = [numbers(before), numbers(after)];
  return { gone: without(a, b), added: without(b, a), blocks: [...count].map(([name, n]) => (n === 1 ? name : `${name} (${n})`)) };
}

const noteClass = "flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 p-3 text-sm font-semibold ring-1 ring-amber-300 dark:bg-amber-950 dark:ring-amber-700";
const when = (ms: number) => new Date(ms).toLocaleString("he-IL", { dateStyle: "short", timeStyle: "short" });
const time = (ms: number) => new Date(ms).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" });

export function BodyEditor({ kind, id, href, title, isPublic, doc, base: firstBase, rendered, names, open, laws, revision: firstRevision, isDraft }: BodyEditorProps) {
  const router = useRouter();
  const backupId = `${kind}:${id}`;
  const revision = useRef(firstRevision);
  const base = useRef(firstBase);
  /** The text on the site, to tell which numbers a save would change. */
  const saved = useRef<JSONContent | null>(null);
  const [waiting] = useState(() => openBackups(backupId, firstRevision, firstBase));
  /** Unsaved changes of this very version: the page opens with them, and the owner just goes on typing. */
  const [resumed, setResumed] = useState(waiting.current);
  /** Unsaved changes of a version that was replaced since. They wait beside the text. */
  const [older, setOlder] = useState<OldBackup | null>(waiting.older);
  const [dirty, setDirty] = useState(waiting.current !== null);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState(isDraft);
  const [message, setMessage] = useState<Message | null>(null);
  const [asking, setAsking] = useState<{ leaveTo: string } | Changes | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [media, setMedia] = useState<{ pos: number; attrs: MediaAttrs } | { files?: File[] } | null>(null);
  const [math, setMath] = useState<(Omit<MathPanelProps, "onSave" | "onDelete" | "onClose"> & { id: number }) | null>(null);
  /** Where the formula goes. It follows what is typed in the text meanwhile. */
  const mathPlace = useRef<{ at: number | null; from: number; to: number }>({ at: null, from: 0, to: 0 });
  const [quote, setQuote] = useState<{ at: number | null; attrs?: QuoteAttrs } | null>(null);
  const saveDraft = useRef(() => {});
  const openMath = useRef<(pos: number | null) => void>(() => {});
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** The text as it was opened or last saved. */
  const clean = useRef<JSONContent | null>(null);
  /** Writes what is still waiting for a pause in the typing. */
  const flush = useRef<(() => void) | null>(null);

  const keys = useMemo(() => BlockKeys.configure({ onSave: () => saveDraft.current(), onMath: (pos) => openMath.current(pos) }), []);
  const editor = useEditor({
    extensions: [...EXTENSIONS, keys],
    content: waiting.current?.doc ?? (doc as JSONContent),
    immediatelyRender: true,
    editorProps: {
      attributes: {
        class: "prose-content min-h-60 outline-none",
        dir: "rtl",
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": kind === "lesson" ? "עריכת גוף השיעור" : "עריכת גוף המאמר",
      },
      handlePaste: (_view, event) => {
        const files = [...(event.clipboardData?.files ?? [])];
        if (!files.length || event.clipboardData?.types.includes("text/html")) return false;
        setMedia({ files });
        return true;
      },
      handleDrop: (_view, event) => {
        const files = [...(event.dataTransfer?.files ?? [])];
        if (!files.length) return false;
        setMedia({ files });
        return true;
      },
      transformPastedHTML: (html) => {
        const clean = cleanPaste(html);
        // after the paste itself, which clears the message
        if (clean.images) setTimeout(() => setMessage({ text: `${clean.images === 1 ? "תמונה אחת לא הודבקה" : `${clean.images} תמונות לא הודבקו`}. אפשר להוסיף אותן דרך "הוספת מדיה".` }));
        return clean.html;
      },
    },
    onTransaction: ({ transaction: { docChanged, mapping } }) => {
      const p = mathPlace.current;
      if (docChanged) mathPlace.current = { at: p.at === null ? null : mapping.map(p.at), from: mapping.map(p.from), to: mapping.map(p.to) };
    },
    onUpdate: ({ editor: e }) => {
      clearTimeout(timer.current);
      // a click alone can add an empty line at the end, and that is no change of the owner's
      if (clean.current && sameText(clean.current, e.getJSON())) {
        flush.current = null;
        clearBackup(backupId);
        setDirty(false);
        return;
      }
      setDirty(true);
      setMessage(null);
      flush.current = () => {
        clearTimeout(timer.current);
        flush.current = null;
        writeBackup(backupId, { doc: e.getJSON(), base: base.current, revision: revision.current });
      };
      timer.current = setTimeout(() => flush.current?.(), 600);
    },
  });

  useEffect(() => {
    // an editor that React already replaced has no schema
    if (saved.current || !editor.schema) return;
    // as the editor writes it, with every attribute
    saved.current = clean.current = editor.schema.nodeFromJSON(doc).toJSON() as JSONContent;
    if (!sameText(clean.current, editor.getJSON())) return;
    clearBackup(backupId);
    // what was kept is what is saved: nothing to tell
    setResumed(null);
    setDirty(false);
  }, [editor, doc, backupId]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => () => flush.current?.(), []);
  // a link of the site does not unload the page, so the browser does not ask
  useEffect(() => {
    if (!dirty) return;
    const ask = (e: MouseEvent) => {
      const link = (e.target as Element).closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement) || link.target === "_blank" || e.ctrlKey || e.metaKey || e.button !== 0 || editor.view.dom.contains(link)) return;
      if (link.origin !== window.location.origin) return;
      e.preventDefault();
      e.stopPropagation();
      setAsking({ leaveTo: link.pathname + link.search + link.hash });
    };
    document.addEventListener("click", ask, true);
    return () => document.removeEventListener("click", ask, true);
  }, [dirty, editor]);

  async function save(mode: "publish" | "draft", sure = false) {
    if (busy) return;
    // plain objects: ProseMirror's attributes have no prototype, and those do not pass to a server action
    const now = JSON.parse(JSON.stringify(editor.getJSON())) as JSONContent;
    if (mode === "publish" && !sure && saved.current) {
      const changes = compare(saved.current, now, names, open);
      if (changes.gone.length || changes.added.length || changes.blocks.length) return setAsking(changes);
    }
    setAsking(null);
    setBusy(true);
    setMessage({ text: "שומר..." });
    // straight to the browser first: whatever happens next, the text is kept
    clearTimeout(timer.current);
    flush.current = null;
    const kept = { base: base.current, revision: revision.current };
    writeBackup(backupId, { doc: now, ...kept });
    const r = await call(() => saveBody({ kind, id, doc: now, base: base.current, revision: revision.current, mode }));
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
    flush.current = null;
    if (more) writeBackup(backupId, { doc: editor.getJSON(), base: base.current, revision: r.revision });
    else clearBackup(backupId);
    clean.current = now;
    setResumed(null);
    setDirty(more);
    setDraft(mode === "draft");
    if (mode === "publish") saved.current = now;
    setMessage(
      mode === "draft"
        ? { text: `נשמר כטיוטה ב-${time(Date.now())}. באתר עוד לא השתנה דבר.` }
        : {
            text: `נשמר ${isPublic ? "באתר " : ""}ב-${time(Date.now())}.${isPublic ? "" : " העמוד עדיין מוסתר מהמבקרים."}`,
            action: (
              <>
              {!isPublic && <ItemButton kind={kind} id={id} title={title} label="פרסום..." />}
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
              </>
            ),
          },
    );
  }
  useEffect(() => {
    saveDraft.current = () => void save("draft");
    openMath.current = (at) => {
      if (math) return;
      const { state, view } = editor;
      const node = at === null ? null : state.doc.nodeAt(at);
      const { selection } = state;
      // beside a block that is chosen as a whole there is no line to write in
      if (!node && selection instanceof NodeSelection && !selection.node.isInline) {
        editor.commands.insertContentAt(selection.to, { type: "paragraph" });
        editor.commands.setTextSelection(selection.to + 1);
      } else if (!node && !(selection instanceof TextSelection)) {
        // chosen cells, or a piece inside a line, stay as they are
        const near = TextSelection.near(state.doc.resolve(selection instanceof NodeSelection ? selection.to : selection.from + 1));
        view.dispatch(state.tr.setSelection(near));
      }
      const { from, to, $from } = editor.state.selection;
      const place = at ?? from;
      const alone = node ? node.type.name === "mathBlock" : $from.parent.type.name === "paragraph" && !$from.parent.content.size && $from.depth === 1;
      const dom = node && at !== null ? view.nodeDOM(at) : null;
      const box = dom instanceof HTMLElement ? dom.getBoundingClientRect() : view.coordsAtPos(place);
      mathPlace.current = { at, from, to: $from.sameParent(editor.state.selection.$to) ? to : from };
      setMath({ id: Date.now(), tex: String(node?.attrs.tex ?? ""), alone, canAlone: canStandAlone(editor, place), isNew: !node, near: { top: box.top, bottom: box.bottom, left: box.left, right: box.right } });
    };
  });

  const leave = (to: string) => {
    router.push(to);
  };
  const onMedia = useCallback((pos: number, attrs: Record<string, unknown>) => setMedia({ pos, attrs: attrs as unknown as MediaAttrs }), []);
  const context = useMemo(
    () => ({
      rendered,
      names,
      open,
      laws,
      onNote: setNote,
      onMedia,
      onMath: (pos: number | null) => openMath.current(pos),
      onQuote: (at: number, attrs: QuoteAttrs) => setQuote({ at, attrs }),
      // after the change itself, which clears the message
      onOpened: (computed: boolean) =>
        setTimeout(() => setMessage({ text: computed ? "נפתח לעריכה. האתר חישב את המספרים האלה, ומעכשיו הם לא יתעדכנו לבד." : "נפתח לעריכה. עכשיו זה תוכן רגיל." })),
    }),
    [rendered, names, open, laws, onMedia],
  );

  return (
    <EditorContext.Provider value={context}>
      <div className="space-y-4">
        {resumed && (
          <div role="status" className={noteClass}>
            ממשיכים מהשינויים שעוד לא נשמרו, מ-{when(resumed.at)}.
            <ManageButton
              look="quiet"
              onClick={() => {
                editor.chain().setContent(doc as JSONContent, { emitUpdate: true }).focus().run();
                setResumed(null);
                setMessage({ text: 'חזרת לנוסח השמור. "ביטול פעולה" מחזיר את השינויים.' });
              }}
            >
              חזרה לנוסח השמור
            </ManageButton>
          </div>
        )}
        {older && (
          <div role="status" className={noteClass}>
            במכשיר הזה יש גם שינויים מ-{when(older.at)} שלא נשמרו, ומאז העמוד השתנה. אפשר פשוט להמשיך לכתוב, והם יחכו כאן.
            <ManageButton
              onClick={() => {
                base.current = older.base;
                editor.chain().setContent(older.doc, { emitUpdate: true }).focus().run();
                // under the usual name before the other one goes
                flush.current?.();
                clearBackup(older.key);
                setOlder(null);
                setMessage({ text: 'השינויים הישנים במקום הטקסט. "ביטול פעולה" מחזיר אותו.' });
              }}
            >
              מעבר לשינויים האלה
            </ManageButton>
            <ManageButton
              look="quiet"
              onClick={() => {
                clearBackup(older.key);
                setOlder(null);
              }}
            >
              מחיקתם
            </ManageButton>
          </div>
        )}
        {draft && <p className="text-sm font-semibold text-violet-800 dark:text-violet-200">זאת טיוטה. מבקרים רואים את הנוסח הקודם עד &quot;שמירה באתר&quot;.</p>}
        <Toolbar editor={editor} onMedia={() => setMedia({})} onMath={() => openMath.current(null)} onQuote={() => setQuote({ at: null })} />
        <EditorContent editor={editor} />
        {Object.keys(names).some((ref) => !open[ref]) && (
          <p className="text-sm text-slate-600 dark:text-slate-400">בלוק שכתוב עליו &quot;נעול&quot; אפשר להזיז, למחוק, או להשאיר עליו הערה ל-Claude.</p>
        )}
      </div>

      <div
        role="region"
        aria-label="שמירה"
        data-edit-bar
        className="fixed inset-x-0 bottom-0 z-[35] border-t border-violet-300 bg-white px-3 py-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] shadow-lg dark:border-violet-700 dark:bg-slate-900"
      >
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-2">
          {asking && "leaveTo" in asking ? (
            <>
              <span className="me-auto text-sm font-bold">לצאת בלי לשמור?</span>
              <ManageButton data-autofocus onClick={() => setAsking(null)}>
                המשך עריכה
              </ManageButton>
              <ManageButton
                look="quiet"
                onClick={() => {
                  flush.current = null;
                  clearTimeout(timer.current);
                  clearBackup(backupId);
                  setDirty(false);
                  leave(asking.leaveTo);
                }}
              >
                יציאה בלי שמירה
              </ManageButton>
            </>
          ) : asking ? (
            <>
              <span role="alert" className="me-auto text-sm font-bold">
                {asking.blocks.length > 0 && <>יימחקו מהעמוד: {asking.blocks.join(", ")}. </>}
                {(asking.gone.length > 0 || asking.added.length > 0) && "השתנו מספרים בטקסט. "}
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
              <ManageButton look="quiet" className="px-2!" onClick={() => (dirty ? setAsking({ leaveTo: href }) : leave(href))}>
                {dirty ? "יציאה" : "סיום"}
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
      {math && (
        <MathPanel
          key={math.id}
          {...math}
          onSave={(value, alone) => {
            putMath(editor, { ...mathPlace.current, value, alone });
            setMath(null);
          }}
          onDelete={() => {
            const { at } = mathPlace.current;
            if (at !== null && editor.state.doc.nodeAt(at)?.type.name.startsWith("math")) editor.chain().deleteRange({ from: at, to: at + 1 }).focus().run();
            setMath(null);
          }}
          onClose={(focus) => {
            setMath(null);
            if (focus) editor.commands.focus();
          }}
        />
      )}
      {quote && (
        <QuotePicker
          laws={laws}
          edit={quote.attrs}
          onClose={() => setQuote(null)}
          onPick={(attrs) => {
            if (quote.at !== null) editor.chain().setNodeSelection(quote.at).updateAttributes("regQuote", attrs).run();
            else insertQuote(editor, attrs);
            setQuote(null);
          }}
        />
      )}
      {media && (
        <MediaPicker
          details
          edit={"attrs" in media ? media.attrs : undefined}
          files={"files" in media ? media.files : undefined}
          onClose={() => setMedia(null)}
          onPick={(attrs) => {
            if (!("attrs" in media)) editor.chain().focus().insertContent({ type: "media", attrs }).run();
            else editor.chain().focus().setNodeSelection(media.pos).updateAttributes("media", attrs).run();
            setMedia(null);
          }}
        />
      )}
    </EditorContext.Provider>
  );
}

/** After the block that the caret is in, or in the place of an empty paragraph. */
function insertQuote(editor: Editor, attrs: QuoteAttrs) {
  const { $from, to } = editor.state.selection;
  const node = { type: "regQuote", attrs };
  const chain = editor.chain().focus();
  if ($from.depth === 0) chain.insertContentAt(to, node);
  else if ($from.depth === 1 && $from.parent.type.name === "paragraph" && !$from.parent.content.size) chain.insertContentAt({ from: $from.before(1), to: $from.after(1) }, node);
  else chain.insertContentAt($from.after(1), node);
  chain.run();
}

/* ───────────── Toolbar ───────────── */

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
      className={cn(iconButtonClass, "w-10 md:w-9", on && "bg-violet-700 text-white hover:bg-violet-800 dark:bg-violet-300 dark:text-slate-950", className)}
    >
      {children}
    </button>
  );
}

function Toolbar({ editor, onMedia, onMath, onQuote }: { editor: Editor; onMedia: () => void; onMath: () => void; onQuote: () => void }) {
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
        keyboard > 0 && (more || s.table) && "flex-wrap",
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
      <Tool label="הוספת טבלה" disabled={s.table} onClick={() => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: false }).run()} className={wide}>
        <Table2 className={icon} aria-hidden />
      </Tool>
      <Tool label="הוספת נוסחה (Alt+=)" onClick={onMath} className={wide}>
        <Sigma className={icon} aria-hidden />
      </Tool>
      <Tool label="הוספת ציטוט מהתקנות" onClick={onQuote} className={wide}>
        <Scale className={icon} aria-hidden />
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
      {s.table && <TableTools editor={editor} />}
      {linking && <LinkDialog editor={editor} onClose={() => setLinking(false)} />}
    </div>
  );
}

const LOOKS: [TableOption, string][] = [
  ["headerRow", "שורת כותרת"],
  ["headerCol", "עמודת כותרת"],
  ["totalRow", "שורת סיכום"],
  ["totalCol", "עמודת סיכום"],
  ["bandRows", "פסים בשורות"],
  ["bandCols", "פסים בעמודות"],
];

/** Everything about the table that the caret is in. One line that scrolls on a phone. */
function TableTools({ editor }: { editor: Editor }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      options: tableOptions(e.getAttributes("table").options),
      chosen: e.isActive("table") && cellsChosen(e),
      merge: e.can().mergeCells(),
      split: e.can().splitCell(),
    }),
  });
  const chain = () => editor.chain().focus();
  const button = (label: string, run: () => void, disabled = false) => (
    <ManageButton key={label} look="quiet" className="shrink-0 px-2!" disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={run}>
      {label}
    </ManageButton>
  );
  const row = "flex w-full gap-x-1 overflow-x-auto border-t border-slate-200 pt-1 md:flex-wrap dark:border-slate-700";
  return (
    <div role="group" aria-label="טבלה" className="w-full space-y-1">
      <div className={row}>
        {button("שורה מעל", () => chain().addRowBefore().run())}
        {button("שורה מתחת", () => chain().addRowAfter().run())}
        {button("עמודה מימין", () => changeColumns(editor, "before"))}
        {button("עמודה משמאל", () => changeColumns(editor, "after"))}
        {button("מחיקת שורה", () => chain().deleteRow().run())}
        {button("מחיקת עמודה", () => changeColumns(editor, "delete"))}
        {s.chosen ? (
          button("מיזוג התאים", () => joinCells(editor, "chosen"), !s.merge)
        ) : (
          <>
            {button("מיזוג עם התא משמאל", () => joinCells(editor, "next"))}
            {button("מיזוג עם התא מתחת", () => joinCells(editor, "below"))}
          </>
        )}
        {button("פיצול התא", () => chain().splitCell().run(), !s.split)}
        {button("עמודה רחבה יותר", () => stepWidth(editor, 1))}
        {button("עמודה צרה יותר", () => stepWidth(editor, -1))}
        {button("רוחב שווה", () => evenWidths(editor))}
        {button("מחיקת הטבלה", () => chain().deleteTable().run())}
      </div>
      <div className={cn(row, "gap-x-4 px-2")}>
        {LOOKS.map(([option, label]) => (
          <label key={option} className="flex min-h-9 shrink-0 items-center gap-1.5 text-sm font-semibold whitespace-nowrap">
            <input type="checkbox" className="size-4" checked={s.options.includes(option)} onChange={() => toggleOption(editor, option)} />
            {label}
          </label>
        ))}
      </div>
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
