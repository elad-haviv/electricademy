import type { Editor } from "@tiptap/core";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import type { Node as PmNode } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { CellSelection, selectedRect, TableMap } from "@tiptap/pm/tables";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import { splitMixed } from "@/components/final-project/mixedText";
import { cellLook, columnWidths, percents, PLAIN_TABLE, placeCells, tableOptions, toSpan, type TableOption } from "@/lib/edits/table";

/** Tables of the visual editor: Word's looks, column widths and joined cells. lib/edits/table.ts says how each one looks. */

const dataAttr = (name: string, fallback: string) => ({
  default: fallback,
  parseHTML: (el: HTMLElement) => el.getAttribute(`data-${name}`) ?? fallback,
  renderHTML: (a: Record<string, unknown>) => ({ [`data-${name}`]: String(a[name]) }),
});

/** The class of every cell, from its place in the table and what the owner chose for the whole of it. */
function looksOf(doc: PmNode): DecorationSet {
  const out: Decoration[] = [];
  doc.descendants((table, at) => {
    if (table.type.name !== "table") return !table.isTextblock;
    const rows = table.children;
    const { cells, cols } = placeCells(rows.map((row) => row.children.map((c) => toSpan(c.attrs.colspan, c.attrs.rowspan))));
    const options = tableOptions(table.attrs.options);
    let rowAt = at + 1;
    rows.forEach((row, r) => {
      let cellAt = rowAt + 1;
      row.children.forEach((cell, c) => {
        out.push(Decoration.node(cellAt, cellAt + cell.nodeSize, { class: cellLook(cells[r]![c]!, rows.length, cols, options).className }));
        // a number and its unit read left to right, as they do on the page
        cell.descendants((node, inside) => {
          let from = cellAt + 1 + inside;
          for (const part of node.isText ? splitMixed(node.text!) : []) {
            if (part.ltr) out.push(Decoration.inline(from, from + part.text.length, { nodeName: "bdi", dir: "ltr" }));
            from += part.text.length;
          }
        });
        cellAt += cell.nodeSize;
      });
      rowAt += row.nodeSize;
    });
    return false;
  });
  return DecorationSet.create(doc, out);
}
const looksKey = new PluginKey<DecorationSet>("tableLooks");
const looks = () =>
  new Plugin<DecorationSet>({
    key: looksKey,
    state: { init: (_, { doc }) => looksOf(doc), apply: (tr, old) => (tr.docChanged ? looksOf(tr.doc) : old) },
    props: { decorations: (state) => looksKey.getState(state) },
  });

/** The widths of the columns as they are on the screen. */
function measure(view: EditorView, tablePos: number, table: PmNode): number[] {
  const map = TableMap.get(table);
  const whole = (view.nodeDOM(tablePos) as HTMLElement).querySelector("tbody")!.getBoundingClientRect().width;
  return Array.from({ length: map.width }, (_, col) => {
    for (let row = 0; row < map.height; row++) {
      const cell = map.map[row * map.width + col]!;
      if (table.nodeAt(cell)?.attrs.colspan !== 1) continue;
      const dom = view.nodeDOM(tablePos + 1 + cell);
      if (dom instanceof HTMLElement) return Math.max(10, Math.round(dom.getBoundingClientRect().width));
    }
    return Math.max(10, Math.round(whole / map.width));
  });
}

const MIN_WIDTH = 48;
/** Moves the line between a column and the next one. */
function shift(widths: number[], col: number, by: number): number[] {
  const next = [...widths];
  const d = Math.round(Math.min(Math.max(by, MIN_WIDTH - widths[col]!), widths[col + 1]! - MIN_WIDTH));
  next[col]! += d;
  next[col + 1]! -= d;
  return next.every((w) => w >= 10) ? next : widths;
}

function saveWidths(view: EditorView, tablePos: number, widths: number[]) {
  const table = view.state.doc.nodeAt(tablePos);
  if (table?.type.name === "table") view.dispatch(view.state.tr.setNodeAttribute(tablePos, "widths", widths.join(" ")));
}

/** The line between two columns is dragged with the mouse. The page is right to left, so a column ends at its left. */
function dragWidths() {
  let hot: { tablePos: number; col: number } | null = null;
  let dragging = false;
  const find = (view: EditorView, e: PointerEvent): typeof hot => {
    const cell = (e.target as HTMLElement).closest?.<HTMLElement>("td,th");
    if (!cell || !view.dom.contains(cell) || !view.editable) return null;
    const box = cell.getBoundingClientRect();
    const end = e.clientX - box.left < 6;
    if (!end && box.right - e.clientX >= 6) return null;
    const $cell = view.state.doc.resolve(view.posAtDOM(cell, 0));
    for (let d = $cell.depth; d > 0; d--) {
      if ($cell.node(d).type.name !== "table") continue;
      const map = TableMap.get($cell.node(d));
      const rect = map.findCell($cell.before(d + 2) - $cell.start(d));
      const col = end ? rect.right - 1 : rect.left - 1;
      return col >= 0 && col < map.width - 1 ? { tablePos: $cell.before(d), col } : null;
    }
    return null;
  };
  return new Plugin({
    props: {
      handleDOMEvents: {
        pointermove(view, e) {
          if (dragging || e.pointerType !== "mouse" || e.buttons) return false;
          hot = find(view, e);
          view.dom.classList.toggle("table-resizing", hot !== null);
          return false;
        },
        pointerleave(view) {
          if (!dragging) view.dom.classList.remove("table-resizing");
          return false;
        },
        pointerdown(view, e) {
          if (e.button !== 0 || e.pointerType !== "mouse" || !(hot = find(view, e))) return false;
          const { tablePos, col } = hot;
          const table = view.state.doc.nodeAt(tablePos)!;
          const widths = measure(view, tablePos, table);
          const box = (view.nodeDOM(tablePos) as HTMLElement).querySelector("tbody")!.getBoundingClientRect();
          const start = e.clientX;
          const guide = document.body.appendChild(document.createElement("div"));
          guide.className = "table-guide";
          const next = (x: number) => shift(widths, col, start - x);
          const draw = (x: number) => {
            guide.style.cssText = `top:${box.top}px;height:${box.height}px;left:${start - (next(x)[col]! - widths[col]!)}px`;
          };
          draw(start);
          dragging = true;
          const move = (ev: PointerEvent) => draw(ev.clientX);
          const stop = (ev: Event) => {
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerup", stop);
            window.removeEventListener("pointercancel", stop);
            window.removeEventListener("keydown", onKey);
            dragging = false;
            guide.remove();
            view.dom.classList.remove("table-resizing");
            if (ev instanceof PointerEvent && ev.type === "pointerup" && Math.abs(ev.clientX - start) > 2 && view.state.doc.nodeAt(tablePos) === table) saveWidths(view, tablePos, next(ev.clientX));
          };
          const onKey = (ev: KeyboardEvent) => ev.key === "Escape" && stop(ev);
          window.addEventListener("pointermove", move);
          window.addEventListener("pointerup", stop);
          window.addEventListener("pointercancel", stop);
          window.addEventListener("keydown", onKey);
          // and no selection of cells starts
          e.preventDefault();
          return true;
        },
        mousedown: () => dragging,
      },
    },
  });
}

const align = {
  align: {
    default: null as string | null,
    parseHTML: (el: HTMLElement) => (["left", "right", "center"].includes(el.style.textAlign) ? el.style.textAlign : null),
    renderHTML: (a: Record<string, unknown>) => (a.align ? { style: `text-align:${String(a.align)}` } : {}),
  },
};
/** What Word's cells hold too, and no blocks of the site. */
const CELL = "(paragraph|bulletList|orderedList|mathBlock)+";

export const TABLE_EXTENSIONS = [
  Table.extend({
    addAttributes: () => ({ options: dataAttr("options", PLAIN_TABLE), widths: dataAttr("widths", "") }),
    renderHTML({ node, HTMLAttributes }) {
      const cols = TableMap.get(node).width;
      const widths = columnWidths(node.attrs.widths, cols);
      return [
        "div",
        { class: "my-6 overflow-x-auto" },
        [
          "table",
          { ...HTMLAttributes, ...(widths && { class: "table-fixed", style: `min-width:${cols * 5}rem` }) },
          ["colgroup", {}, ...(widths ? percents(widths).map((w) => ["col", { style: `width:${w}` }]) : [])],
          ["tbody", 0],
        ],
      ];
    },
    addProseMirrorPlugins() {
      return [...(this.parent?.() ?? []), looks(), dragWidths()];
    },
    // its own view would draw the widths its own way
  }).configure({ resizable: false, View: null }),
  TableRow,
  TableHeader.extend({ content: CELL, addAttributes() { return { ...this.parent?.(), ...align }; } }),
  TableCell.extend({ content: CELL, addAttributes() { return { ...this.parent?.(), ...align }; } }),
];

/* ───────────── What the toolbar does ───────────── */

/** Adds or removes columns, and keeps the widths of the others. */
export function changeColumns(editor: Editor, what: "before" | "after" | "delete") {
  const { left, right, map, table, tableStart } = selectedRect(editor.state);
  const old = columnWidths(table.attrs.widths, map.width);
  const chain = editor.chain().focus();
  if (what === "delete") chain.deleteColumn();
  else if (what === "before") chain.addColumnBefore();
  else chain.addColumnAfter();
  if (old) {
    const next = [...old];
    if (what === "delete") next.splice(left, right - left);
    else next.splice(what === "before" ? left : right, 0, Math.round(old.reduce((a, b) => a + b, 0) / old.length));
    chain.command(({ tr }) => {
      const now = tr.doc.nodeAt(tableStart - 1);
      // nothing is deleted when every column is chosen
      if (now?.type.name === "table" && TableMap.get(now).width === next.length) tr.setNodeAttribute(tableStart - 1, "widths", next.join(" "));
      return true;
    });
  }
  chain.run();
}

/** One step wider or narrower, for whoever has no mouse to drag with. */
export function stepWidth(editor: Editor, sign: 1 | -1) {
  const { left, right, map, table, tableStart } = selectedRect(editor.state);
  if (map.width < 2) return;
  const widths = measure(editor.view, tableStart - 1, table);
  const step = (sign * widths.reduce((a, b) => a + b, 0)) / 25;
  const last = right === map.width;
  saveWidths(editor.view, tableStart - 1, last ? shift(widths, left - 1, -step) : shift(widths, right - 1, step));
  editor.commands.focus();
}

export function evenWidths(editor: Editor) {
  const { map, tableStart } = selectedRect(editor.state);
  saveWidths(editor.view, tableStart - 1, Array.from({ length: map.width }, () => 100));
  editor.commands.focus();
}

export function toggleOption(editor: Editor, option: TableOption) {
  const now = tableOptions(editor.getAttributes("table").options);
  editor
    .chain()
    .focus()
    .updateAttributes("table", { options: (now.includes(option) ? now.filter((o) => o !== option) : [...now, option]).join(" ") })
    .run();
}

/** Joins the chosen cells; from a single cell, joins it with the next one in its row, or with the one below. */
export function joinCells(editor: Editor, with_: "chosen" | "next" | "below") {
  if (with_ !== "chosen") {
    const { state, view } = editor;
    const { map, table, tableStart, left, top } = selectedRect(state);
    const at = map.map[top * map.width + left]!;
    const other = map.nextCell(at, with_ === "next" ? "horiz" : "vert", 1);
    if (other === null || !table.nodeAt(other)) return;
    view.dispatch(state.tr.setSelection(CellSelection.create(state.doc, tableStart + at, tableStart + other)));
  }
  editor.chain().focus().mergeCells().run();
}

export const cellsChosen = (editor: Editor) => editor.state.selection instanceof CellSelection && editor.state.selection.ranges.length > 1;
