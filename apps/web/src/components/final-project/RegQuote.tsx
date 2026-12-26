import Link from "next/link";
import { getInterpretation, getLegislationEntry, interpretationHasQuote, legislationHasQuote, legislationTitle, OFFICIAL_REPOSITORY_URL } from "@electricademy/content";

/**
 * A regulation quoted word for word. The quote is shown only if it appears verbatim in the site's
 * legislation library; otherwise the block says so and shows nothing, so a retyped or drifted
 * wording never reaches a learner. The same check runs in the content tests.
 */
export function RegQuote({
  doc,
  quote,
  reg,
  section,
  verified,
}: {
  /** Slug of the document in the legislation library. */
  doc: string;
  /** The exact wording. */
  quote: string;
  /** How the clause is called, e.g. "תקנה 2(ה)". */
  reg: string;
  /** The regulation's number for the link's anchor, e.g. "2". */
  section?: string;
  /** When the wording was last compared with the library, e.g. "22.12.2026". */
  verified: string;
}) {
  const entry = getLegislationEntry(doc);
  const title = legislationTitle(doc) ?? entry?.wikisourceTitle ?? doc;
  const href = `/law/${doc}${section ? `#s-${section}` : ""}`;
  if (!entry || !legislationHasQuote(doc, quote)) {
    return (
      <aside className="my-6 rounded-xl bg-amber-50 p-4 text-sm ring-1 ring-amber-300 dark:bg-amber-950/40 dark:ring-amber-800">
        <p className="font-bold">{reg}: הציטוט הוסר</p>
        <p className="mt-1">
          הנוסח שנכתב כאן אינו זהה לנוסח שבמאגר החקיקה של האתר, ולכן אינו מוצג.{" "}
          {entry && <Link href={href}>לנוסח במאגר</Link>}
        </p>
      </aside>
    );
  }
  return (
    <figure className="quote-box my-6 rounded-xl bg-white p-4 ring-1 ring-slate-300 dark:bg-slate-900 dark:ring-slate-700">
      <p className="!mt-0 !mb-3 flex flex-wrap items-center gap-2 text-xs font-bold">
        <span className="rounded-md bg-slate-900 px-2 py-0.5 text-spark-300 dark:bg-slate-700">{reg}</span>
        <span className="text-slate-600 dark:text-slate-400">נוסח התקנה, מילה במילה</span>
      </p>
      <blockquote className="!my-0 !border-s-4 !border-spark-500 !ps-3 font-medium text-slate-900 dark:text-slate-100">{quote}</blockquote>
      <figcaption className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
        {title}. <Link href={href}>לנוסח המלא</Link>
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
