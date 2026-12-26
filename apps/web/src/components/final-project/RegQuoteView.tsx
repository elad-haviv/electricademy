import Link from "next/link";
import type { ReactNode } from "react";
import { OFFICIAL_REPOSITORY_URL } from "@electricademy/content/legislation";
import { readRanges, type Range } from "@/lib/edits/marks";

export interface RegQuoteProps {
  /** Slug of the document in the legislation library. */
  doc: string;
  /** The exact wording. Clauses that follow each other have a line each. */
  quote: string;
  /** How the clause is called, e.g. "תקנה 2(ה)". */
  reg: string;
  /** The regulation's number for the link's anchor, e.g. "2". */
  section?: string;
  /** When the wording was last compared with the library, e.g. "22.12.2026". */
  verified: string;
  /** The parts that are highlighted, by character: "3-10 15-20". */
  highlight?: string;
  /** "true" when the quote is only a part of its clause. */
  part?: string;
}

/** A quote with its highlighted parts, a paragraph for each clause. */
function QuoteText({ quote, ranges }: { quote: string; ranges: Range[] }) {
  return quote.split("\n").map((line, i, all) => {
    const start = all.slice(0, i).reduce((n, l) => n + l.length + 1, 0);
    const out: ReactNode[] = [];
    let at = 0;
    for (const [a, b] of ranges) {
      const [from, to] = [Math.max(at, a - start), Math.min(line.length, b - start)];
      if (to <= from) continue;
      out.push(line.slice(at, from), <mark key={from}>{line.slice(from, to)}</mark>);
      at = to;
    }
    return (
      <span key={i} className="mt-2 block first:mt-0">
        {out}
        {line.slice(at)}
      </span>
    );
  });
}

/** How a quoted regulation looks. Whoever shows it checks the wording first: RegQuote on the page, the server for the editor. */
export function RegQuoteView({ doc, quote, reg, section, verified, highlight, part, title, children }: RegQuoteProps & { title: string; /** In place of the words, while they are being marked. */ children?: ReactNode }) {
  const ranges = readRanges(highlight, quote.length);
  return (
    <figure className="quote-box my-6 rounded-xl bg-white p-4 ring-1 ring-slate-300 dark:bg-slate-900 dark:ring-slate-700">
      <p className="!mt-0 !mb-3 flex flex-wrap items-center gap-2 text-xs font-bold">
        <span className="rounded-md bg-slate-900 px-2 py-0.5 text-spark-300 dark:bg-slate-700">{reg}</span>
        <span className="text-slate-600 dark:text-slate-400">{part ? "קטע מהתקנה, מילה במילה" : "נוסח התקנה, מילה במילה"}</span>
      </p>
      <blockquote className="!my-0 !border-s-4 !border-spark-500 !ps-3 font-medium text-slate-900 dark:text-slate-100">{children ?? <QuoteText quote={quote} ranges={ranges} />}</blockquote>
      <figcaption className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
        {title}. <Link href={`/law/${doc}${section ? `#s-${section}` : ""}`}>לנוסח המלא</Link>
        {ranges.length > 0 && <span className="block">ההדגשות אינן במקור.</span>}
        <details>
          <summary className="min-h-8 cursor-pointer content-center">על מקור הנוסח</summary>
          הנוסח הושווה למאגר החקיקה של האתר ב-{verified}. המאגר מבוסס על ויקיטקסט; הנוסח המחייב הוא זה שפורסם ברשומות, ב
          <a href={OFFICIAL_REPOSITORY_URL} rel="noopener noreferrer" target="_blank">
            מאגר התקנות הרשמי
          </a>
          .
        </details>
      </figcaption>
    </figure>
  );
}
