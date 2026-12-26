"use client";

import { useContext, useEffect, useRef, useState } from "react";
import { mergeAttributes, Node, type NodeViewProps } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from "@tiptap/react";
import { Highlighter, ListChecks, Scissors, Undo2 } from "lucide-react";
import { cn } from "@electricademy/ui";
import { RegQuoteView, type RegQuoteProps } from "@/components/final-project/RegQuoteView";
import { placeOfQuote, type QuoteAttrs } from "@/lib/edits/law";
import { cutRanges, quoteWords, readRanges, toggleRange, writeRanges, type Range } from "@/lib/edits/marks";
import { EditorContext } from "./editorContext";
import { AddHere, BlockBar, outline } from "./editorNodes";
import { call, iconButtonClass, ManageButton } from "./ui";

/** A regulation, word for word. Its words cannot be typed over: they are chosen, highlighted and shortened. */

type Mode = "mark" | "cut";

/** The words of a quote, to choose a part of them: by dragging, by a click on the first and the last, or with the arrows. */
function Words({ quote, ranges, mode, onPick }: { quote: string; ranges: Range[]; mode: Mode; onPick: (r: Range) => void }) {
  const lines = quoteWords(quote);
  const words = lines.flat();
  const [cursor, setCursor] = useState(0);
  const [first, setFirst] = useState<number | null>(null);
  const [last, setLast] = useState<number | null>(null);
  const drag = useRef<{ from: number; armed: boolean; moved: boolean } | null>(null);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => box.current?.focus(), []);

  const pick = (a: number, b: number) => {
    setFirst(null);
    setLast(null);
    onPick([words[Math.min(a, b)]!.at, words[Math.max(a, b)]!.end]);
  };
  const wordAt = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-word]");
    return el && box.current?.contains(el) ? Number(el.dataset.word) : null;
  };
  const tap = (i: number) => {
    setCursor(i);
    if (first === null) {
      setFirst(i);
      setLast(i);
    } else pick(first, i);
  };
  const chosen = (i: number) => first !== null && last !== null && i >= Math.min(first, last) && i <= Math.max(first, last);

  let n = 0;
  return (
    <span
      ref={box}
      data-words
      tabIndex={0}
      role="application"
      aria-label={`${mode === "mark" ? "הדגשה" : "קיצור"}: חצים למעבר בין המילים, Enter על המילה הראשונה ועל האחרונה`}
      className="block cursor-pointer touch-pan-y rounded outline-none select-none"
      onPointerDown={(e) => {
        const i = wordAt(e.clientX, e.clientY);
        if (i === null || e.button !== 0) return;
        e.preventDefault();
        box.current?.focus();
        drag.current = { from: i, armed: first !== null, moved: false };
      }}
      onPointerMove={(e) => {
        const i = wordAt(e.clientX, e.clientY);
        if (i === null) return;
        const d = drag.current;
        if (d && e.pointerType === "mouse" && !d.armed) {
          if (i !== d.from) d.moved = true;
          if (d.moved) {
            setFirst(d.from);
            setLast(i);
          }
        } else if (first !== null) setLast(i);
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        drag.current = null;
        if (!d) return;
        const i = wordAt(e.clientX, e.clientY);
        if (d.moved) pick(d.from, i ?? last ?? d.from);
        else if (i !== null) tap(i);
      }}
      onPointerCancel={() => (drag.current = null)}
      onKeyDown={(e) => {
        const step = e.key === "ArrowLeft" ? 1 : e.key === "ArrowRight" ? -1 : 0;
        if (step) {
          const next = Math.min(words.length - 1, Math.max(0, cursor + step));
          setCursor(next);
          if (first !== null) setLast(next);
        } else if (e.key === "Enter" || e.key === " ") tap(cursor);
        else if (e.key === "Escape" && first !== null) {
          setFirst(null);
          setLast(null);
        } else return;
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      {lines.map((line, l) => (
        <span key={l} className="mt-2 block first:mt-0">
          {line.map((w) => {
            const i = n++;
            const marked = ranges.some(([a, b]) => a < w.end && w.at < b);
            return (
              <span
                key={i}
                data-word={i}
                className={cn(
                  "rounded-sm py-0.5",
                  marked && "bg-spark-300/70 dark:bg-spark-400/30",
                  chosen(i) ? "bg-violet-200! dark:bg-violet-700!" : "hover:bg-violet-100 dark:hover:bg-violet-900",
                  i === cursor && "[[data-words]:focus-visible_&]:outline-2 [[data-words]:focus-visible_&]:outline-violet-600",
                )}
              >
                {w.text}
              </span>
            );
          })}
        </span>
      ))}
      <span role="status" className="sr-only">
        {words[cursor]?.text}
        {first !== null && " תחילת הקטע נבחרה"}
      </span>
    </span>
  );
}

function QuoteView(props: NodeViewProps) {
  const { laws, onQuote } = useContext(EditorContext);
  const a = props.node.attrs as QuoteAttrs;
  const [mode, setMode] = useState<Mode | null>(null);
  const [error, setError] = useState("");
  const ranges = readRanges(a.highlight, a.quote.length);

  /** Back to the page, with the quote chosen, so that the keys reach the editor again. */
  function finish() {
    setMode(null);
    setError("");
    const pos = props.getPos();
    if (pos !== undefined) props.editor.chain().setNodeSelection(pos).focus().run();
  }
  function pick(range: Range) {
    if (mode === "mark") return props.updateAttributes({ highlight: writeRanges(toggleRange(ranges, range)) });
    finish();
    const [from, to] = range;
    if (from === 0 && to === a.quote.length) return;
    props.updateAttributes({ quote: a.quote.slice(from, to), highlight: writeRanges(cutRanges(ranges, range)), part: "true" });
  }
  async function whole() {
    const r = await call(() => placeOfQuote(a.doc, a.quote, a.reg));
    if (!r.ok || !r.full) return setError(r.ok ? "אי אפשר להחזיר את הנוסח המלא של הקטע הזה." : r.error);
    const at = Math.max(0, r.full.quote.indexOf(a.quote));
    props.updateAttributes({ ...r.full, highlight: writeRanges(ranges.map(([x, y]) => [x + at, y + at])) });
  }

  const tool = (label: string, icon: React.ReactNode, run: () => void, on?: boolean) => (
    <button type="button" className={cn(iconButtonClass, on && "bg-violet-700 text-white hover:bg-violet-800 dark:bg-violet-300 dark:text-slate-950")} aria-label={label} title={label} aria-pressed={on} onClick={run}>
      {icon}
    </button>
  );
  const toggle = (m: Mode) => () => {
    setError("");
    setMode(mode === m ? null : m);
  };
  return (
    <NodeViewWrapper className={outline(props.selected || mode !== null)} role="group" aria-label={`ציטוט מהתקנות, ${a.reg}`}>
      <BlockBar {...(props as ReactNodeViewProps)} selected={props.selected || mode !== null} label="ציטוט">
        {tool("הדגשת מילים", <Highlighter className="size-4" aria-hidden />, toggle("mark"), mode === "mark")}
        {tool("קיצור הציטוט", <Scissors className="size-4" aria-hidden />, toggle("cut"), mode === "cut")}
        {a.part && tool("החזרת הנוסח המלא", <Undo2 className="size-4" aria-hidden />, whole)}
        {tool("החלפת הסעיפים", <ListChecks className="size-4" aria-hidden />, () => onQuote(props.getPos() ?? 0, a))}
      </BlockBar>
      {(mode || error) && (
        <div contentEditable={false} className="flex flex-wrap items-center gap-2 rounded-t-xl bg-violet-100 px-3 py-1.5 text-sm font-semibold dark:bg-violet-950">
          <span role={error ? "alert" : undefined} className="me-auto">
            {error || (mode === "mark" ? "גוררים על המילים, או לוחצים על הראשונה ועל האחרונה. אותה פעולה שוב מסירה את ההדגשה." : "בוחרים את החלק שיישאר: גוררים עליו, או לוחצים על המילה הראשונה ועל האחרונה.")}
          </span>
          <ManageButton
            look="quiet"
            className="px-2!"
            onClick={finish}
          >
            {mode === "cut" ? "ביטול" : "סיום"}
          </ManageButton>
        </div>
      )}
      <div contentEditable={false} inert={mode === null} className="select-none">
        <RegQuoteView {...(a as RegQuoteProps)} title={laws[a.doc] ?? ""}>
          {mode && <Words key={mode + a.quote} quote={a.quote} ranges={ranges} mode={mode} onPick={pick} />}
        </RegQuoteView>
      </div>
      <AddHere {...(props as ReactNodeViewProps)} />
    </NodeViewWrapper>
  );
}

const KEYS = ["doc", "reg", "section", "verified", "quote", "highlight", "part"];
export const QuoteNode = Node.create({
  name: "regQuote",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes: () =>
    Object.fromEntries(KEYS.map((k) => [k, { default: "", parseHTML: (el: HTMLElement) => el.getAttribute(`data-${k}`) ?? "", renderHTML: (a: Record<string, string>) => ({ [`data-${k}`]: a[k] }) }])),
  parseHTML: () => [{ tag: "div[data-electricademy-quote]" }],
  renderHTML: ({ HTMLAttributes }) => ["div", mergeAttributes(HTMLAttributes, { "data-electricademy-quote": "" })],
  addNodeView: () =>
    ReactNodeViewRenderer(QuoteView, {
      // the words are chosen, not dragged with the block
      stopEvent: ({ event }) => event.target instanceof Element && Boolean(event.target.closest("[data-words],button,select")),
    }),
});
