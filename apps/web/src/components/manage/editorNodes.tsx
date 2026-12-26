"use client";

import { useContext, type ReactNode } from "react";
import { Extension, mergeAttributes, Node, type Editor, type JSONContent } from "@tiptap/core";
import { NodeSelection, TextSelection } from "@tiptap/pm/state";
import { NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from "@tiptap/react";
import { ArrowDown, ArrowUp, Lock, LockOpen, MessageSquarePlus, Plus, Settings2, Trash2 } from "lucide-react";
import { cn } from "@electricademy/ui";
import { Media, type MediaProps } from "@/components/Media";
import { EditorContext } from "./editorContext";
import { iconButtonClass, manageButtonClass } from "./styles";

const NAMES: Record<string, string> = {
  Quiz: "שאלה לתרגול",
  MiniQuiz: "שאלה לתרגול",
  Predict: "שאלת ניחוש",
  FindMistake: "תרגיל: מצאו את הטעות",
  Recall: "שאלת חזרה",
  Calc: "חישוב",
  Step: "שלב בפתרון",
  WorkedExample: "דוגמה פתורה",
  RegQuote: "ציטוט מהתקנות",
  InterpretationQuote: "ציטוט מפירוש רשמי",
  LessonSim: "סימולטור",
  AglPhoto: "תמונה מהקורס",
  N: "מספר עם יחידה",
  bdi: "טקסט משמאל לימין",
  text: "קטע מיוחד",
  ProjectSheet: "גיליון בתיק הפרויקט",
};
export const blockName = (name: string | undefined) => NAMES[name ?? ""] ?? "רכיב של האתר";

/* ───────────── Moving blocks ───────────── */

/** Position of the top-level block that holds the selection. */
function topBlock(editor: Editor): number | null {
  const { $from } = editor.state.selection;
  return $from.depth === 0 ? (editor.state.selection instanceof NodeSelection ? $from.pos : null) : $from.before(1);
}

export function moveBlock(editor: Editor, step: -1 | 1, at: number | null = topBlock(editor)): boolean {
  const { doc, tr } = editor.state;
  const node = at === null ? null : doc.nodeAt(at);
  if (at === null || !node) return false;
  const index = doc.resolve(at).index(0);
  const other = doc.maybeChild(index + step);
  if (!other) return false;
  const inside = editor.state.selection.from - at;
  const target = step === 1 ? at + other.nodeSize : at - other.nodeSize;
  tr.delete(at, at + node.nodeSize).insert(target, node);
  tr.setSelection(node.isAtom ? NodeSelection.create(tr.doc, target) : TextSelection.near(tr.doc.resolve(target + Math.max(1, inside))));
  editor.view.dispatch(tr.scrollIntoView());
  editor.view.focus();
  return true;
}

export function addParagraph(editor: Editor, at: number) {
  editor
    .chain()
    .insertContentAt(at, { type: "paragraph" })
    .setTextSelection(at + 1)
    .focus()
    .run();
}

export function BlockBar({ editor, getPos, node, deleteNode, selected, label, children }: ReactNodeViewProps & { label: string; children?: ReactNode }) {
  const pos = () => getPos() ?? null;
  return (
    <div
      contentEditable={false}
      className={cn(
        "absolute bottom-full end-2 z-10 items-center rounded-xl bg-white shadow-md ring-1 ring-violet-600 dark:bg-slate-900 dark:ring-violet-400",
        selected ? "flex" : "hidden group-focus-within/block:flex group-hover/block:flex",
      )}
    >
      <span className="flex items-center gap-1 px-3 text-xs font-bold whitespace-nowrap text-violet-800 dark:text-violet-200">{label}</span>
      {children}
      <button type="button" className={iconButtonClass} aria-label="הזזה למעלה" onClick={() => moveBlock(editor, -1, pos())}>
        <ArrowUp className="size-4" aria-hidden />
      </button>
      <button type="button" className={iconButtonClass} aria-label="הזזה למטה" onClick={() => moveBlock(editor, 1, pos())}>
        <ArrowDown className="size-4" aria-hidden />
      </button>
      <button
        type="button"
        className={iconButtonClass}
        aria-label={`מחיקה: ${label}. אפשר לבטל עם "ביטול פעולה"`}
        onClick={() => {
          deleteNode();
          editor.commands.focus();
        }}
        data-size={node.nodeSize}
      >
        <Trash2 className="size-4" aria-hidden />
      </button>
    </div>
  );
}

/** Room to write before the first block and after every block that has no text of its own. */
export function AddHere({ editor, getPos, node }: ReactNodeViewProps) {
  const add = (after: boolean) => () => {
    const pos = getPos();
    if (pos !== undefined) addParagraph(editor, after ? pos + node.nodeSize : pos);
  };
  const line = "absolute inset-x-0 z-[5] flex h-11 items-center justify-center text-violet-800 opacity-70 hover:opacity-100 focus-visible:opacity-100 md:opacity-0 dark:text-violet-200";
  const plus = <Plus className="size-6 rounded-full bg-white p-1 ring-1 ring-violet-600 dark:bg-slate-900 dark:ring-violet-400" aria-hidden />;
  return (
    <span contentEditable={false}>
      {getPos() === 0 && (
        <button type="button" aria-label="הוספת פסקה מעל" className={cn(line, "-top-9")} onClick={add(false)}>
          {plus}
        </button>
      )}
      <button type="button" aria-label="הוספת פסקה מתחת" className={cn(line, "-bottom-9")} onClick={add(true)}>
        {plus}
      </button>
    </span>
  );
}

export const outline = (selected: boolean) =>
  cn("group/block relative my-8 rounded-xl outline-offset-4 outline-violet-600 hover:outline-2 dark:outline-violet-300", selected && "outline-2");

function LockedView(props: ReactNodeViewProps) {
  const { rendered, names, open, onNote, onOpened } = useContext(EditorContext);
  const ref = String(props.node.attrs.ref);
  const inside = open[ref];
  const name = blockName(names[ref]);
  return (
    <NodeViewWrapper className={outline(props.selected)} data-locked={name} role="group" aria-label={inside ? name : `${name}, בלוק נעול`}>
      <BlockBar
        {...props}
        label={`${inside ? "" : "נעול · "}${name}`}
      >
        {inside && (
          <button
            type="button"
            className={manageButtonClass("quiet", "px-2")}
            onClick={() => {
              const pos = props.getPos();
              if (pos === undefined) return;
              props.editor.chain().insertContentAt({ from: pos, to: pos + 1 }, inside.blocks as JSONContent[]).focus(pos + 1).run();
              onOpened(inside.computed);
            }}
          >
            <LockOpen className="size-4" aria-hidden />
            פתיחה לעריכה
          </button>
        )}
        <button
          type="button"
          className={iconButtonClass}
          aria-label="הערה ל-Claude על הבלוק הזה"
          onClick={(e) => {
            const words: string[] = [];
            const block = e.currentTarget.closest("[data-locked]")?.querySelector("[data-look]");
            const texts = block && document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
            while (texts?.nextNode()) words.push(texts.currentNode.nodeValue ?? "");
            onNote(`${name}: ${words.join(" ").replace(/\s+/g, " ").trim()}`.slice(0, 2000));
          }}
        >
          <MessageSquarePlus className="size-4" aria-hidden />
        </button>
      </BlockBar>
      <div data-look inert contentEditable={false} className="select-none">
        {rendered[ref] ?? (
          <p className="flex items-center gap-2 rounded-xl bg-slate-100 p-4 dark:bg-slate-800">
            <Lock className="size-4" aria-hidden />
            {name}
          </p>
        )}
      </div>
      <AddHere {...props} />
    </NodeViewWrapper>
  );
}

export const Locked = Node.create({
  name: "locked",
  group: "block",
  atom: true,
  selectable: true,
  draggable: true,
  addAttributes: () => ({ ref: { default: "", parseHTML: (el) => el.getAttribute("data-ref"), renderHTML: (a) => ({ "data-ref": a.ref as string }) } }),
  parseHTML: () => [{ tag: "div[data-electricademy-locked]" }],
  renderHTML: ({ HTMLAttributes }) => ["div", mergeAttributes(HTMLAttributes, { "data-electricademy-locked": "" })],
  addNodeView: () => ReactNodeViewRenderer(LockedView),
});

function ChipView({ node, selected }: ReactNodeViewProps) {
  const { rendered, names } = useContext(EditorContext);
  const ref = String(node.attrs.ref);
  const name = blockName(names[ref]);
  return (
    <NodeViewWrapper
      as="span"
      title={`${name}, נעול`}
      className={cn("inline-block rounded bg-violet-100/70 px-1 leading-6 dark:bg-violet-950", selected && "outline-2 outline-violet-600 dark:outline-violet-300")}
    >
      <span inert className="select-none">
        {rendered[ref] ?? name}
      </span>
    </NodeViewWrapper>
  );
}

export const Chip = Node.create({
  name: "chip",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,
  addAttributes: () => ({ ref: { default: "", parseHTML: (el) => el.getAttribute("data-ref"), renderHTML: (a) => ({ "data-ref": a.ref as string }) } }),
  parseHTML: () => [{ tag: "span[data-electricademy-chip]" }],
  renderHTML: ({ HTMLAttributes }) => ["span", mergeAttributes(HTMLAttributes, { "data-electricademy-chip": "" })],
  addNodeView: () => ReactNodeViewRenderer(ChipView),
});

function MediaView(props: ReactNodeViewProps) {
  const { onMedia } = useContext(EditorContext);
  return (
    <NodeViewWrapper className={outline(props.selected)}>
      <BlockBar {...props} label="מדיה">
        <button type="button" className={iconButtonClass} aria-label="החלפה, תיאור, כיתוב ורוחב" onClick={() => onMedia(props.getPos() ?? 0, props.node.attrs)}>
          <Settings2 className="size-4" aria-hidden />
        </button>
      </BlockBar>
      <div inert contentEditable={false}>
        <Media {...(props.node.attrs as MediaProps)} />
      </div>
      <AddHere {...props} />
    </NodeViewWrapper>
  );
}

const MEDIA_KEYS = ["src", "kind", "alt", "caption", "width"];
export const MediaNode = Node.create({
  name: "media",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes: () =>
    Object.fromEntries(MEDIA_KEYS.map((k) => [k, { default: "", parseHTML: (el: HTMLElement) => el.getAttribute(`data-${k}`) ?? "", renderHTML: (a: Record<string, string>) => ({ [`data-${k}`]: a[k] }) }])),
  parseHTML: () => [{ tag: "div[data-electricademy-media]" }],
  renderHTML: ({ HTMLAttributes }) => ["div", mergeAttributes(HTMLAttributes, { "data-electricademy-media": "" })],
  addNodeView: () => ReactNodeViewRenderer(MediaView),
});

const CALLOUTS: Record<string, { name: string; icon: string; look: string }> = {
  note: { name: "הערה", icon: "📝", look: "bg-slate-50 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800" },
  tip: { name: "טיפ", icon: "💡", look: "bg-brand-50 ring-brand-200 dark:bg-brand-950/50 dark:ring-brand-900" },
  warning: { name: "אזהרה", icon: "⚠️", look: "bg-amber-50 ring-amber-200 dark:bg-amber-950/40 dark:ring-amber-900" },
};

function CalloutView(props: ReactNodeViewProps) {
  const type = CALLOUTS[String(props.node.attrs.type)] ?? CALLOUTS.note!;
  return (
    <NodeViewWrapper className={cn("group/block relative my-6 flex gap-3 rounded-xl p-4 ring-1 [&_p]:my-0!", type.look)}>
      <BlockBar {...props} label="תיבה">
        <select
          aria-label="סוג התיבה"
          value={String(props.node.attrs.type)}
          onChange={(e) => props.updateAttributes({ type: e.target.value })}
          className="h-11 rounded-lg bg-transparent px-2 text-sm font-semibold dark:bg-slate-900"
        >
          {Object.entries(CALLOUTS).map(([k, c]) => (
            <option key={k} value={k}>
              {c.name}
            </option>
          ))}
        </select>
      </BlockBar>
      <span aria-hidden contentEditable={false} className="text-xl leading-7">
        {type.icon}
      </span>
      <NodeViewContent className="min-w-0 flex-1" />
    </NodeViewWrapper>
  );
}

export const CalloutNode = Node.create({
  name: "callout",
  group: "block",
  content: "(paragraph|bulletList|orderedList|heading|blockquote|table|mathBlock)+",
  defining: true,
  addAttributes: () => ({ type: { default: "note", parseHTML: (el) => el.getAttribute("data-type") ?? "note", renderHTML: (a) => ({ "data-type": a.type as string }) } }),
  parseHTML: () => [{ tag: "div[data-electricademy-callout]" }],
  renderHTML: ({ HTMLAttributes }) => ["div", mergeAttributes(HTMLAttributes, { "data-electricademy-callout": "" }), 0],
  addNodeView: () => ReactNodeViewRenderer(CalloutView),
});

/** Alt+Shift+arrows move the block that the caret is in; Enter on a locked block opens a line after it. */
export const BlockKeys = Extension.create<{ onSave: () => void; onMath: (pos: number | null) => void }>({
  name: "blockKeys",
  addOptions: () => ({ onSave: () => {}, onMath: () => {} }),
  addKeyboardShortcuts() {
    return {
      "Alt-Shift-ArrowUp": ({ editor }) => moveBlock(editor, -1),
      "Alt-Shift-ArrowDown": ({ editor }) => moveBlock(editor, 1),
      "Mod-s": () => {
        this.options.onSave();
        return true;
      },
      // as in Word
      "Alt-=": () => {
        this.options.onMath(null);
        return true;
      },
      Enter: ({ editor }) => {
        const { selection } = editor.state;
        if (!(selection instanceof NodeSelection)) return false;
        const name = selection.node.type.name;
        if (name === "mathInline" || name === "mathBlock") {
          this.options.onMath(selection.from);
          return true;
        }
        if (!["locked", "media", "regQuote"].includes(name)) return false;
        addParagraph(editor, selection.to);
        return true;
      },
    };
  },
});
