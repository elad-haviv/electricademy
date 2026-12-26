import Link from "next/link";
import { getInterpretation, getLegislationEntry, interpretationHasQuote, legislationTitle, quoteParagraphs } from "@electricademy/content";
import { RegQuoteView, type RegQuoteProps } from "./RegQuoteView";

/**
 * A regulation quoted word for word. The quote is shown only if it appears verbatim in the site's
 * legislation library; otherwise the block says so and shows nothing, so a retyped or drifted
 * wording never reaches a learner. The same check runs in the content tests.
 */
export function RegQuote(props: RegQuoteProps) {
  const { doc, quote, reg, section } = props;
  const entry = getLegislationEntry(doc);
  if (!entry || !quoteParagraphs(doc, quote)) {
    return (
      <aside className="my-6 rounded-xl bg-amber-50 p-4 text-sm ring-1 ring-amber-300 dark:bg-amber-950/40 dark:ring-amber-800">
        <p className="font-bold">{reg}: הציטוט הוסר</p>
        <p className="mt-1">
          הנוסח שנכתב כאן אינו זהה לנוסח שבמאגר החקיקה של האתר, ולכן אינו מוצג.{" "}
          {entry && <Link href={`/law/${doc}${section ? `#s-${section}` : ""}`}>לנוסח במאגר</Link>}
        </p>
      </aside>
    );
  }
  return <RegQuoteView {...props} title={legislationTitle(doc) ?? entry.wikisourceTitle} />;
}

/**
 * Sentences from a published answer of the Interpretation Committee, word for word. Like RegQuote, a
 * sentence that is not found in the site's copy of the answer is not shown.
 */
export function InterpretationQuote({ id, quotes, verified }: { id: string; quotes: string[]; verified: string }) {
  const item = getInterpretation(id);
  const href = `/law/interpretations/${id}`;
  if (!item || quotes.some((q) => !interpretationHasQuote(id, q))) {
    return (
      <aside className="my-6 rounded-xl bg-amber-50 p-4 text-sm ring-1 ring-amber-300 dark:bg-amber-950/40 dark:ring-amber-800">
        <p className="font-bold">פירוש {id}: הציטוט הוסר, כי הוא אינו זהה לנוסח שבמאגר.</p>
      </aside>
    );
  }
  return (
    <figure className="quote-box my-6 rounded-xl bg-white p-4 ring-1 ring-slate-300 dark:bg-slate-900 dark:ring-slate-700">
      <p className="!mt-0 !mb-3 flex flex-wrap items-center gap-2 text-xs font-bold">
        <span className="rounded-md bg-slate-900 px-2 py-0.5 text-spark-300 dark:bg-slate-700">
          ועדת הפירושים, <bdi dir="ltr">{id}</bdi>
        </span>
        <span className="text-slate-600 dark:text-slate-400">קטעים מהתשובה, מילה במילה</span>
      </p>
      {quotes.map((q) => (
        <blockquote key={q} className="!my-2 !border-s-4 !border-spark-500 !ps-3 font-medium text-slate-900 dark:text-slate-100">
          {q}
        </blockquote>
      ))}
      <figcaption className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
        {item.title}. <Link href={href}>לשאלה ולתשובה המלאות</Link>. הושווה למאגר האתר ב-{verified}.
      </figcaption>
    </figure>
  );
}
