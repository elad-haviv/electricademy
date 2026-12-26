import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { cellLook, columnWidths, percents, placeCells, tableOptions, toSpan } from "@/lib/edits/table";
import { Mixed } from "./final-project/Mixed";

/**
 * A table that says more than Markdown can: joined cells, column widths, and the looks of a table in Word. Written by
 * the visual editor (lib/edits/mdx.ts). <Table> draws its rows and cells, so <Row> and <Cell> only hold what is in them.
 */

interface CellProps {
  colSpan?: string;
  rowSpan?: string;
  align?: "left" | "right" | "center";
  children?: ReactNode;
}
export const Row = ({ children }: { children?: ReactNode }) => <>{children}</>;
export const Cell = ({ children }: CellProps) => <>{children}</>;

const elements = <P,>(children: ReactNode) => Children.toArray(children).filter((c): c is ReactElement<P> => isValidElement(c));

/** Numbers and units in a line of text, kept left to right. */
const mixed = (children: ReactNode) =>
  Children.map(children, (c) =>
    isValidElement<{ children?: ReactNode }>(c) && c.type === "p"
      ? cloneElement(c, undefined, Children.map(c.props.children, (t) => (typeof t === "string" ? <Mixed text={t} /> : t)))
      : c,
  );

export function Table({ options, widths, children }: { options?: string; widths?: string; children?: ReactNode }) {
  const rows = elements<{ children?: ReactNode }>(children).map((row) => elements<CellProps>(row.props.children));
  const { cells, cols } = placeCells(rows.map((row) => row.map((c) => toSpan(c.props.colSpan, c.props.rowSpan))));
  const on = tableOptions(options);
  const wide = columnWidths(widths, cols);
  return (
    <div role="group" aria-label="טבלה" tabIndex={0} className="my-6 overflow-x-auto">
      <table className={wide ? "table-fixed" : undefined} style={wide ? { minWidth: `${cols * 5}rem` } : undefined}>
        {wide && (
          <colgroup>
            {percents(wide).map((width, i) => (
              <col key={i} style={{ width }} />
            ))}
          </colgroup>
        )}
        <tbody>
          {rows.map((row, r) => (
            <tr key={r}>
              {row.map((cell, i) => {
                const at = cells[r]![i]!;
                const { className, scope } = cellLook(at, rows.length, cols, on);
                const Tag = scope ? "th" : "td";
                return (
                  <Tag key={i} scope={scope} className={className} colSpan={at.colspan} rowSpan={at.rowspan} style={cell.props.align ? { textAlign: cell.props.align } : undefined}>
                    {mixed(cell.props.children)}
                  </Tag>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
