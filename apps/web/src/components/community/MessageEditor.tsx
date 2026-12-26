"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { mergeAttributes, Node, type JSONContent } from "@tiptap/core";
import { EditorContent, NodeViewWrapper, ReactNodeViewRenderer, useEditor, useEditorState, type Editor, type NodeViewProps } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { AtSign, Bold, Link2, List, ListOrdered, Quote as QuoteIcon, X } from "lucide-react";
import { cn } from "@electricademy/ui";
import { cleanPaste } from "@/components/manage/cleanPaste";
import { searchPeople } from "@/lib/community/actions";
import { safeHref } from "@/lib/community/doc";
import { Avatar } from "./Avatar";
import { field, quietButton } from "./styles";

const Mention = Node.create({
  name: "mention",
  group: "inline",
  inline: true,
  atom: true,
  selectable: false,
  addAttributes: () => ({ id: { default: null }, label: { default: "" } }),
  parseHTML: () => [{ tag: "span[data-mention]", getAttrs: (el) => ({ id: el.getAttribute("data-mention"), label: (el.textContent ?? "").replace(/^@/, "") }) }],
  renderHTML: ({ node }) => ["span", { "data-mention": String(node.attrs.id), class: "mention" }, `@${node.attrs.label}`],
  renderText: ({ node }) => `@${node.attrs.label}`,
});

/** Words of another message. They can be taken out and not changed; the server checks them against the message. */
const Quoted = Node.create({
  name: "quote",
  group: "block",
  atom: true,
  draggable: false,
  // a click on it does not select it, or the next letter would take its place
  selectable: false,
  addAttributes: () => ({ post: { default: 0 }, name: { default: "" }, text: { default: "" } }),
  parseHTML: () => [{ tag: "div[data-quote]", getAttrs: (el) => ({ post: Number(el.getAttribute("data-quote")), name: el.getAttribute("data-name") ?? "", text: el.textContent ?? "" }) }],
  renderHTML: ({ node, HTMLAttributes }) => ["div", mergeAttributes({ class: HTMLAttributes.class as string }, { "data-quote": String(node.attrs.post), "data-name": String(node.attrs.name) }), String(node.attrs.text)],
  addNodeView: () => ReactNodeViewRenderer(QuotedView),
});

function QuotedView({ editor, node, getPos, deleteNode }: NodeViewProps) {
  /** A press on the quote goes on to write after it; on the quote itself nothing can be typed. */
  function after(e: React.MouseEvent) {
    if ((e.target as Element).closest("button")) return;
    e.preventDefault();
    editor.commands.setTextSelection((getPos() ?? 0) + node.nodeSize + 1);
    focus(editor);
  }
  return (
    <NodeViewWrapper className="quoted relative pe-12" contentEditable={false} onMouseDown={after}>
      <p className="font-bold">
        {node.attrs.name ? (
          <>
            <bdi>{String(node.attrs.name)}</bdi> כתב/ה:
          </>
        ) : (
          "ציטוט"
        )}
      </p>
      <p className="line-clamp-4" dir="auto">
        {String(node.attrs.text) || "הציטוט לא מוצג, כי ההודעה המקורית השתנתה או הוסרה."}
      </p>
      <button type="button" aria-label="הסרת הציטוט" title="הסרת הציטוט" onClick={deleteNode} className="absolute end-0 top-0 grid size-11 place-items-center rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700">
        <X className="size-4" aria-hidden />
      </button>
    </NodeViewWrapper>
  );
}

/** Not Tiptap's focus command: on phones it first puts the cursor at the very start, and when that is a quote nothing can be typed. */
const focus = (e: Editor) => e.view.focus();
function toEnd(e: Editor) {
  e.commands.setTextSelection(e.state.doc.content.size);
  focus(e);
}

const EXTENSIONS = [
  StarterKit.configure({
    heading: false,
    code: false,
    codeBlock: false,
    horizontalRule: false,
    strike: false,
    italic: false,
    underline: false,
    link: { openOnClick: false, autolink: true, linkOnPaste: true, defaultProtocol: "https", protocols: ["http", "https"], isAllowedUri: (url) => safeHref(url.includes("://") ? url : `https://${url}`) !== null },
  }),
  Mention,
  Quoted,
];

const SYMBOLS = ["Ω", "µ", "φ", "Δ", "√", "²", "³", "°", "±", "×", "·", "≤", "≥", "≈", "∞", "π"];

/** What the form around the editor can do with it. */
export interface EditorApi {
  json: () => JSONContent;
  isEmpty: () => boolean;
  focus: () => void;
  clear: () => void;
  quote: (post: number, name: string, text: string) => void;
  mention: (id: string, name: string) => void;
}

interface Person {
  id: string;
  name: string;
  here: boolean;
  manager: boolean;
}

export interface MessageEditorProps {
  label: string;
  placeholder?: string;
  initial?: JSONContent;
  threadId: number | null;
  autoFocus?: boolean;
  onReady?: (api: EditorApi) => void;
  onChange?: (doc: JSONContent, empty: boolean) => void;
  /** Ctrl+Enter, or ⌘+Enter. */
  onSubmit?: () => void;
  describedBy?: string;
  /** While the message is being sent: what is typed then would be lost. */
  readOnly?: boolean;
}

export function MessageEditor({ label, placeholder, initial, threadId, autoFocus, onReady, onChange, onSubmit, describedBy, readOnly = false }: MessageEditorProps) {
  const listId = useId();
  const box = useRef<HTMLDivElement>(null);
  const [notice, setNotice] = useState("");
  const [picker, setPicker] = useState<{ from: number; to: number; query: string; top: number; right: number } | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  /** What was searched and not found. */
  const [nobody, setNobody] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  /** Escape closes the list until the next @. */
  const closedAt = useRef<number | null>(null);
  const keys = useRef<(e: KeyboardEvent) => boolean>(() => false);
  const latest = useRef({ onChange, onSubmit });
  useEffect(() => {
    latest.current = { onChange, onSubmit };
  });

  function look(e: Editor) {
    const { empty, $from, from } = e.state.selection;
    const before = empty && $from.parent.isTextblock ? $from.parent.textBetween(0, $from.parentOffset, "\n", "\uFFFC") : "";
    const found = /(?:^|[\s(\uFFFC])@([\p{L}\p{M}\p{N}'"׳״._-]*(?: [\p{L}\p{M}\p{N}'"׳״._-]*)?)$/u.exec(before);
    const at = found ? from - found[1]!.length - 1 : null;
    if (!found || at === null || closedAt.current === at || !box.current) {
      if (at === null) closedAt.current = null;
      return setPicker(null);
    }
    const caret = e.view.coordsAtPos(at);
    const frame = box.current.getBoundingClientRect();
    setPicker({ from: at, to: from, query: found[1]!, top: caret.bottom - frame.top + 6, right: Math.min(Math.max(8, frame.right - caret.right - 8), Math.max(8, frame.width - 264)) });
  }

  const editor = useEditor({
    extensions: EXTENSIONS,
    content: initial,
    immediatelyRender: true,
    editorProps: {
      attributes: {
        class: "message-body min-h-32 p-4 outline-none lg:min-h-36",
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": label,
        ...(describedBy && { "aria-describedby": describedBy }),
        ...(placeholder && { "data-placeholder": placeholder }),
      },
      handleKeyDown: (_view, e) => {
        if (keys.current(e)) return true;
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
          latest.current.onSubmit?.();
          return true;
        }
        return false;
      },
      handlePaste: (_view, e) => {
        if (!e.clipboardData?.files.length || e.clipboardData.types.includes("text/html")) return false;
        setNotice("אי אפשר להוסיף תמונות להודעה.");
        return true;
      },
      handleDrop: (_view, e) => {
        if (!e.dataTransfer?.files.length) return false;
        setNotice("אי אפשר להוסיף תמונות להודעה.");
        return true;
      },
      transformPastedHTML: (html) => {
        // a piece that was copied from this editor already has only what belongs here
        if (html.includes("data-pm-slice")) return html;
        const clean = cleanPaste(html);
        if (clean.images) setTimeout(() => setNotice("הטקסט הודבק בלי התמונות."));
        return clean.html;
      },
    },
    onUpdate: ({ editor: e }) => {
      setNotice("");
      latest.current.onChange?.(e.getJSON(), blank(e));
    },
    onTransaction: ({ editor: e }) => look(e),
    onBlur: () => setPicker(null),
  });

  useEffect(() => {
    if (editor.isDestroyed) return;
    if (autoFocus) toEnd(editor);
    onReady?.({
      json: () => JSON.parse(JSON.stringify(editor.getJSON())) as JSONContent,
      isEmpty: () => blank(editor),
      focus: () => focus(editor),
      clear: () => void editor.commands.clearContent(true),
      quote: (post, name, text) => {
        const chain = editor.chain();
        // on an empty box the quote comes first; otherwise after what was written so far
        if (blank(editor) && !editor.getJSON().content?.some((c) => c.type === "quote")) chain.setContent({ type: "doc", content: [{ type: "quote", attrs: { post, name, text } }, { type: "paragraph" }] }, { emitUpdate: true });
        else chain.insertContentAt(editor.state.doc.content.size, [{ type: "quote", attrs: { post, name, text } }, { type: "paragraph" }]);
        chain.run();
        toEnd(editor);
      },
      mention: (id, name) => {
        if (JSON.stringify(editor.getJSON()).includes(JSON.stringify(id))) return toEnd(editor);
        toEnd(editor);
        editor.commands.insertContent([{ type: "mention", attrs: { id, label: name } }, { type: "text", text: " " }]);
      },
    });
    // once for each editor
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor]);

  useEffect(() => {
    if (!editor.isDestroyed) editor.setEditable(!readOnly, false);
  }, [editor, readOnly]);

  /* ───────────── Mentions ───────────── */

  const query = picker?.query;
  useEffect(() => {
    if (query === undefined) return;
    let stale = false;
    const timer = setTimeout(async () => {
      const r = await searchPeople(query, threadId).catch(() => null);
      if (stale) return;
      setPeople(r?.ok ? r.people : []);
      setNobody(r?.ok && !r.people.length ? query : null);
      setActive(0);
    }, query ? 150 : 0);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [query, threadId]);

  function pick(person: Person) {
    if (!picker) return;
    focus(editor);
    editor.commands.insertContentAt({ from: picker.from, to: picker.to }, [{ type: "mention", attrs: { id: person.id, label: person.name } }, { type: "text", text: " " }]);
    setPicker(null);
  }
  const open = picker !== null && people.length > 0;
  useEffect(() => {
    keys.current = (e) => {
      if (!picker || !open) return false;
      if (e.key === "ArrowDown") setActive((active + 1) % people.length);
      else if (e.key === "ArrowUp") setActive((active + people.length - 1) % people.length);
      else if ((e.key === "Enter" && !e.ctrlKey && !e.metaKey) || e.key === "Tab") pick(people[active]!);
      else if (e.key === "Escape") {
        closedAt.current = picker.from;
        setPicker(null);
      } else return false;
      return true;
    };
  });
  useEffect(() => {
    // not in the page yet, or already replaced by a new one
    if (editor.isDestroyed) return;
    const dom = editor.view.dom;
    if (open) {
      dom.setAttribute("aria-controls", listId);
      dom.setAttribute("aria-activedescendant", `${listId}-${active}`);
    } else {
      dom.removeAttribute("aria-controls");
      dom.removeAttribute("aria-activedescendant");
    }
  }, [editor, open, active, listId]);

  return (
    <div
      ref={box}
      data-composer
      className="relative rounded-2xl border border-control bg-white focus-within:outline-2 focus-within:outline-brand-600 dark:border-control-dark dark:bg-slate-950 dark:focus-within:outline-brand-300"
    >
      <Toolbar editor={editor} />
      <EditorContent editor={editor} />
      {notice && (
        <p role="status" className="px-4 pb-3 text-sm font-semibold">
          {notice}
        </p>
      )}
      {open && (
        <ul id={listId} role="listbox" aria-label="אנשים לתיוג" style={{ top: picker.top, right: picker.right }} className="absolute z-20 w-64 overflow-hidden rounded-xl bg-white py-1 shadow-lg ring-1 ring-slate-300 dark:bg-slate-900 dark:ring-slate-600">
          {people.map((p, i) => (
            <li
              key={p.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              // the editor keeps its cursor, and a phone its keyboard
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => pick(p)}
              className={cn("flex min-h-11 cursor-pointer items-center gap-2 px-3", i === active && "bg-brand-100 dark:bg-brand-950")}
            >
              <Avatar person={p} className="size-7! text-xs!" />
              <span className="min-w-0 py-1 leading-5">
                <bdi className="block font-semibold break-words">{p.name}</bdi>
                {(p.manager || p.here) && <span className="block text-xs text-slate-600 dark:text-slate-400">{p.manager ? "מנהל האתר" : "בדיון הזה"}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {picker && query && nobody === query && (
        <p style={{ top: picker.top, right: picker.right }} className="absolute z-20 w-64 rounded-xl bg-white p-3 text-sm shadow-lg ring-1 ring-slate-300 dark:bg-slate-900 dark:ring-slate-600">
          לא מצאנו כאן את השם הזה. בלי בחירה מהרשימה לא תישלח התראה.
        </p>
      )}
      <p role="status" className="sr-only">
        {picker && query && nobody === query ? "לא מצאנו כאן את השם הזה" : open ? `${people.length} אנשים לבחירה, בחצים וב-Enter` : ""}
      </p>
    </div>
  );
}

/** Nothing was written by the person: a quote alone is not a message. */
const blank = (e: Editor) => !e.state.doc.textContent.trim() && !JSON.stringify(e.getJSON()).includes('"mention"');

/* ───────────── Toolbar ───────────── */

function Tool({ label, on, onClick, children, ...rest }: { label: string; on?: boolean; onClick: () => void; children: ReactNode; "aria-expanded"?: boolean }) {
  return (
    <button
      type="button"
      tabIndex={-1}
      data-tool
      aria-label={label}
      title={label}
      aria-pressed={on}
      {...rest}
      // the text keeps its selection, and a phone its keyboard
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-lg text-slate-700 hover:bg-slate-100 md:size-10 dark:text-slate-200 dark:hover:bg-slate-800",
        on && "bg-brand-100 text-brand-800 dark:bg-brand-950 dark:text-brand-200",
      )}
    >
      {children}
    </button>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const bar = useRef<HTMLDivElement>(null);
  const [panel, setPanel] = useState<"link" | "symbols" | null>(null);
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({ bold: e.isActive("bold"), bullets: e.isActive("bulletList"), numbers: e.isActive("orderedList"), quote: e.isActive("blockquote"), link: e.isActive("link") }),
  });
  const chain = () => {
    focus(editor);
    return editor.chain();
  };
  const icon = "size-5";

  // the whole bar is one stop of the Tab key, and the arrows walk in it
  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") return focus(editor);
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    const tools = [...bar.current!.querySelectorAll<HTMLElement>("[data-tool]")];
    const at = tools.indexOf(document.activeElement as HTMLElement);
    const next = e.key === "Home" ? 0 : e.key === "End" ? tools.length - 1 : (at + (e.key === "ArrowLeft" ? 1 : -1) + tools.length) % tools.length;
    e.preventDefault();
    tools[next]?.focus();
  }
  useEffect(() => {
    bar.current?.querySelector("[data-tool]")?.setAttribute("tabindex", "0");
  }, []);

  function mention() {
    const { $from } = editor.state.selection;
    const before = $from.parent.textBetween(0, $from.parentOffset, "\n", "\uFFFC");
    chain().insertContent(/(^|\s)$/.test(before) ? "@" : " @").run();
  }

  return (
    <div className="border-b border-slate-200 dark:border-slate-700">
      <div ref={bar} role="toolbar" aria-label="עיצוב ההודעה" onKeyDown={onKeyDown} className="flex flex-wrap items-center gap-0.5 p-1">
        <Tool label="מודגש" on={s.bold} onClick={() => chain().toggleBold().run()}>
          <Bold className={icon} aria-hidden />
        </Tool>
        <Tool label="רשימת תבליטים" on={s.bullets} onClick={() => chain().toggleBulletList().run()}>
          <List className={cn(icon, "-scale-x-100")} aria-hidden />
        </Tool>
        <Tool label="רשימה ממוספרת" on={s.numbers} onClick={() => chain().toggleOrderedList().run()}>
          <ListOrdered className={cn(icon, "-scale-x-100")} aria-hidden />
        </Tool>
        <Tool label="קטע מצוטט, למשל מהתקנות" on={s.quote} onClick={() => chain().toggleBlockquote().run()}>
          <QuoteIcon className={cn(icon, "-scale-x-100")} aria-hidden />
        </Tool>
        <Tool label="קישור" on={s.link || panel === "link"} onClick={() => setPanel(panel === "link" ? null : "link")}>
          <Link2 className={icon} aria-hidden />
        </Tool>
        <Tool label="תיוג של מישהו מהקהילה" onClick={mention}>
          <AtSign className={icon} aria-hidden />
        </Tool>
        <Tool label="סימנים: אוהם, שורש, מעלות" aria-expanded={panel === "symbols"} onClick={() => setPanel(panel === "symbols" ? null : "symbols")}>
          <span aria-hidden className="text-lg leading-none font-bold">
            Ω
          </span>
        </Tool>
      </div>
      {panel === "symbols" && (
        <div role="group" aria-label="סימנים" className="flex flex-wrap gap-0.5 border-t border-slate-200 p-1 dark:border-slate-700">
          {SYMBOLS.map((c) => (
            <button key={c} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => chain().insertContent({ type: "text", text: c }).run()} className="grid size-11 place-items-center rounded-lg text-lg hover:bg-slate-100 md:size-9 dark:hover:bg-slate-800">
              {c}
            </button>
          ))}
        </div>
      )}
      {panel === "link" && <LinkRow editor={editor} onClose={() => setPanel(null)} />}
    </div>
  );
}

function LinkRow({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const current = String(editor.getAttributes("link").href ?? "");
  const [href, setHref] = useState(current);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const { empty, from, to } = editor.state.selection;
  const errorId = useId();
  useEffect(() => input.current?.focus(), []);

  function add() {
    const typed = href.trim();
    const full = safeHref(/^https?:\/\//i.test(typed) ? typed : `https://${typed}`);
    if (!full || !/\.[^\s.]+/.test(full)) return setError("הכתובת לא תקינה. דוגמה: https://example.com");
    focus(editor);
    const chain = editor.chain();
    if (empty && !current) chain.insertContent([{ type: "text", text: typed, marks: [{ type: "link", attrs: { href: full } }] }, { type: "text", text: " " }]).run();
    else chain.setTextSelection({ from, to }).extendMarkRange("link").setLink({ href: full }).run();
    onClose();
  }

  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 p-2 dark:border-slate-700">
      <input
        ref={input}
        dir="ltr"
        type="url"
        inputMode="url"
        aria-label="כתובת הקישור"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        placeholder="https://example.com"
        value={href}
        onChange={(e) => setHref(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add();
          } else if (e.key === "Escape") {
            onClose();
            focus(editor);
          }
        }}
        className={cn(field, "min-w-0 flex-1 basis-52")}
      />
      <button type="button" onClick={add} className={quietButton}>
        {current ? "עדכון" : "הוספה"}
      </button>
      {current && (
        <button
          type="button"
          className={quietButton}
          onClick={() => {
            focus(editor);
            editor.chain().extendMarkRange("link").unsetLink().run();
            onClose();
          }}
        >
          הסרת הקישור
        </button>
      )}
      {error && (
        <p id={errorId} role="alert" className="basis-full text-sm font-semibold text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
    </div>
  );
}
