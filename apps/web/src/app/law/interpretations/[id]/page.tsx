import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ExternalLink } from "lucide-react";
import { getInterpretation, INTERPRETATION_CATEGORIES, interpretationRefHref, listInterpretations } from "@electricademy/content";
import { ReportMistake } from "@/components/feedback/ReportMistake";
import { AsideLinks, asideLinkClass, ReadingPage } from "@/components/reading/ReadingPage";
import { hebrewDate, refLabel } from "@/lib/interpretations";

export function generateStaticParams() {
  return listInterpretations().map((i) => ({ id: i.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const i = getInterpretation(id);
  return i ? { title: `${i.title} (פירוש ${i.number})`, description: i.summary ?? `${INTERPRETATION_CATEGORIES[i.category].title}: ${i.title}` } : {};
}

export default async function InterpretationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const i = getInterpretation(id);
  if (!i) notFound();
  const related = listInterpretations().filter((o) => o.id !== i.id && o.category === i.category).slice(0, 6);

  return (
    <ReadingPage
      back={
        <nav aria-label="פירורי לחם" className="flex flex-wrap gap-x-2 text-sm text-brand-700 dark:text-brand-300">
          <Link href="/law">חוק החשמל ותקנותיו</Link>
          <span aria-hidden>/</span>
          <Link href="/law/interpretations">פירושים</Link>
        </nav>
      }
      meta={[INTERPRETATION_CATEGORIES[i.category].title, `פירוש ${i.number}`, i.date && hebrewDate(i.date), i.published, i.issuer].filter(Boolean).join(" · ")}
      title={i.title}
      aside={
        <>
          {i.regulations.length > 0 && (
            <AsideLinks title="חל על">
              {i.regulations.map((r) => (
                <li key={`${r.slug}-${r.section ?? ""}`}>
                  <Link href={interpretationRefHref(r)} className={asideLinkClass}>
                    {refLabel(r)}
                  </Link>
                </li>
              ))}
            </AsideLinks>
          )}
          {related.length > 0 && (
            <AsideLinks title={`עוד בנושא ${INTERPRETATION_CATEGORIES[i.category].title}`}>
              {related.map((o) => (
                <li key={o.id}>
                  <Link href={`/law/interpretations/${o.id}`} className={asideLinkClass}>
                    {o.title} (פירוש {o.number})
                  </Link>
                </li>
              ))}
            </AsideLinks>
          )}
        </>
      }
    >
      <div className="max-w-[45rem] space-y-8 lg:text-lg">
        {i.summary && (
          <div className="rounded-xl border-s-4 border-spark-400 bg-slate-100/70 px-4 py-3 dark:bg-slate-800/60">
            <p className="text-xs font-black text-slate-600 dark:text-slate-400">בקצרה</p>
            <p className="mt-1 leading-relaxed">{i.summary}</p>
          </div>
        )}
        {i.regulations.length > 0 && (
          <div className="text-sm lg:hidden">
            <span className="font-bold">חל על: </span>
            {i.regulations.map((r, n) => (
              <span key={`${r.slug}-${r.section ?? ""}`}>
                {n > 0 && " · "}
                <Link href={interpretationRefHref(r)} className="text-brand-700 underline dark:text-brand-300">
                  {refLabel(r)}
                </Link>
              </span>
            ))}
          </div>
        )}

        {i.question && (
          <section aria-labelledby="question" className="space-y-3">
            <h2 id="question" className="text-xl font-black">הפנייה</h2>
            {i.question.map((p, n) => (
              <Para key={n} text={p} />
            ))}
          </section>
        )}

        {i.answer && (
          <section aria-labelledby="answer" className="space-y-3">
            <h2 id="answer" className="text-xl font-black">התשובה</h2>
            {i.answer.map((p, n) => (
              <Para key={n} text={p} />
            ))}
          </section>
        )}

        {i.scanned && (
          <p className="rounded-xl border border-slate-200 bg-white px-4 py-3 leading-relaxed dark:border-slate-800 dark:bg-slate-900">
            זהו מסמך סרוק, ואין לו נוסח טקסט באתר. לקריאת הפירוש פתחו את{" "}
            <a href={i.sourceUrl} target="_blank" rel="noopener" className="font-bold text-brand-700 underline dark:text-brand-300">
              המסמך המקורי (PDF)
            </a>
            .
          </p>
        )}

        {i.body && (
          <section aria-label="נוסח הפירוש" className="space-y-3">
            {i.body.map((p, n) => (
              <Para key={n} text={p} />
            ))}
          </section>
        )}

        <p className="rounded-xl bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-950 dark:bg-amber-950/40 dark:text-amber-100">
          {i.issuer === "ועדת הפירושים" ? "הטקסט חולץ אוטומטית מהמסמך שפרסמה חברת החשמל בארכיון החלטות ועדת הפירושים, וייתכנו בו שגיאות העתקה" : `הנוסח כפי שפורסם על ידי ${i.issuer}`}
          {i.summary && "; התקציר שלנו"}. הנוסח הקובע הוא{" "}
          <a href={i.sourceUrl} target="_blank" rel="noopener" className="inline-flex items-center gap-1 font-bold underline">
            המסמך הרשמי (PDF)
            <ExternalLink className="size-3" aria-hidden />
          </a>
          .
        </p>

        <ReportMistake about={`interpretation:${i.id}`} />

        {related.length > 0 && (
          <nav aria-labelledby="related" className="lg:hidden border-t border-slate-200 pt-6 dark:border-slate-800">
            <h2 id="related" className="text-lg font-black">פירושים נוספים בנושא {INTERPRETATION_CATEGORIES[i.category].title}</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {related.map((o) => (
                <li key={o.id}>
                  <Link href={`/law/interpretations/${o.id}`} className="font-semibold text-brand-700 dark:text-brand-300">
                    {o.title} (פירוש {o.number})
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    </ReadingPage>
  );
}

/** A short line without closing punctuation ("שאלה ראשונה", "לסיכום:") is a subheading in the source. */
function Para({ text }: { text: string }) {
  const subheading = text.length <= 40 && !/[.,;?!"]$/.test(text);
  return <p className={subheading ? "pt-2 font-bold text-slate-900 dark:text-white" : "leading-relaxed text-slate-800 dark:text-slate-200"}>{text}</p>;
}
