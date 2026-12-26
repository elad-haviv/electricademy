"use client";

import { useContext, useMemo } from "react";
import { Node, type Editor, type NodeViewProps } from "@tiptap/core";
import { TextSelection, type Transaction } from "@tiptap/pm/state";
import { NodeViewWrapper, ReactNodeViewRenderer } from "@tiptap/react";
import { cn } from "@electricademy/ui";
import { texHtml } from "@/lib/edits/tex";
import { EditorContext } from "./editorContext";

/** Formulas of the visual editor: `mathInline` inside a sentence and `mathBlock` on a line of its own. */

function MathView({ node, selected, getPos }: NodeViewProps) {
  const { onMath } = useContext(EditorContext);
  const block = node.type.name === "mathBlock";
  const tex = String(node.attrs.tex);
  const html = useMemo(() => texHtml(tex, block), [tex, block]);
  return (
    <NodeViewWrapper
      as={block ? "div" : "span"}
      dir="ltr"
      title="עריכת הנוסחה"
      data-math-view
      onClick={() => onMath(getPos() ?? null)}
      className={cn("cursor-pointer rounded outline-violet-600 hover:bg-violet-100 dark:outline-violet-300 dark:hover:bg-violet-950", block ? "my-4 block overflow-x-auto py-1" : "inline-block px-0.5", selected && "outline-2")}
    >
      <span contentEditable={false} dangerouslySetInnerHTML={{ __html: html }} />
    </NodeViewWrapper>
  );
}

const tex = { tex: { default: "", parseHTML: (el: HTMLElement) => el.getAttribute("data-tex") ?? "", renderHTML: (a: Record<string, unknown>) => ({ "data-tex": String(a.tex) }) } };

export const MathInline = Node.create({
  name: "mathInline",
  group: "inline",
  inline: true,
  atom: true,
  addAttributes: () => tex,
  parseHTML: () => [{ tag: "span[data-tex]" }],
  renderHTML: ({ HTMLAttributes }) => ["span", HTMLAttributes, String(HTMLAttributes["data-tex"])],
  renderText: ({ node }) => String(node.attrs.tex),
  addNodeView: () => ReactNodeViewRenderer(MathView),
});

export const MathBlock = Node.create({
  name: "mathBlock",
  group: "block",
  atom: true,
  addAttributes: () => tex,
  parseHTML: () => [{ tag: "div[data-tex]" }],
  renderHTML: ({ HTMLAttributes }) => ["div", HTMLAttributes, String(HTMLAttributes["data-tex"])],
  renderText: ({ node }) => String(node.attrs.tex),
  addNodeView: () => ReactNodeViewRenderer(MathView),
});

/** Whether a formula at this place can stand on a line of its own. */
export function canStandAlone(editor: Editor, pos: number): boolean {
  const { doc, schema } = editor.state;
  const $pos = doc.resolve(pos);
  if (doc.nodeAt(pos)?.type.name === "mathBlock") return true;
  if ($pos.depth === 0 || $pos.parent.type.name !== "paragraph") return false;
  const outer = $pos.node(-1);
  const after = $pos.indexAfter(-1);
  return outer.canReplaceWith(after, after, schema.nodes.mathBlock!);
}

/** Puts a formula where the caret was, or in the place of the one at `at`. */
export function putMath(editor: Editor, { at, from, to, value, alone }: { at: number | null; from: number; to: number; value: string; alone: boolean }) {
  const { state } = editor;
  const { mathInline, mathBlock, paragraph } = state.schema.nodes;
  const tr = state.tr;
  const old = at === null ? null : state.doc.nodeAt(at);
  // the formula went away while the panel was open
  if (at !== null && old?.type !== mathInline && old?.type !== mathBlock) return;
  const attrs = { tex: value };
  if (old?.type === mathBlock && !alone) {
    tr.replaceWith(at!, at! + 1, paragraph!.create(null, mathInline!.create(attrs)));
    tr.setSelection(TextSelection.create(tr.doc, at! + 2));
  } else if (old && (old.type === mathBlock) === alone) {
    tr.setNodeMarkup(at!, null, attrs, old.marks);
    tr.setSelection(TextSelection.near(tr.doc.resolve(at! + 1)));
  } else {
    const start = at ?? from;
    if (alone) standAlone(tr, start, at === null ? to : at + 1, mathBlock!.create(attrs));
    else {
      const node = mathInline!.create(attrs, null, state.doc.resolve(start).marks());
      tr.replaceWith(start, at === null ? to : at + 1, node);
      tr.setSelection(TextSelection.create(tr.doc, start + 1));
    }
  }
  editor.view.dispatch(tr.scrollIntoView());
  editor.view.focus();
}

/** Opens the paragraph at `from`-`to` and puts the formula between its two parts. */
function standAlone(tr: Transaction, from: number, to: number, formula: ReturnType<NonNullable<typeof tr.doc.type.schema.nodes.mathBlock>["create"]>) {
  tr.delete(from, to);
  tr.split(from);
  tr.insert(from + 1, formula);
  const after = tr.doc.resolve(from + 3);
  // what was before it is empty: only the formula stays, where the place allows it
  const $before = tr.doc.resolve(from);
  if (!$before.parent.content.size) {
    const index = $before.index(-1);
    if ($before.node(-1).canReplace(index, index + 1)) {
      tr.setSelection(TextSelection.near(after));
      tr.delete($before.before(), $before.after());
      return;
    }
  }
  tr.setSelection(TextSelection.near(after));
}
