import { Night } from "@/components/Night";
import type { Metadata } from "next";
import Link from "next/link";
import { INTERPRETATION_CATEGORIES, INTERPRETATIONS_IEC_URL, INTERPRETATIONS_SOURCE_URL, listInterpretations, type InterpretationCategory } from "@electricademy/content";
import { siteImage } from "@/lib/edits/catalog";
import { PageBanner } from "@/components/PageBanner";
import { InterpretationIndex, type InterpretationIndexGroup } from "@/components/law/InterpretationIndex";
import { hebrewDate, regulationLabels } from "@/lib/interpretations";

export const metadata: Metadata = {
  title: "פירושים לחוק החשמל ולתקנות",
  description: "ספריית הפירושים של מינהל החשמל וועדת הפירושים לחוק החשמל ולתקנות החשמל, לפי קטגוריות: הארקות, לוחות, מוליכים וכבלים, מעגלים, מקורות זינה, מתקנים מיוחדים ורישוי.",
};

export default async function InterpretationsPage() {
  const all = listInterpretations();
  const groups: InterpretationIndexGroup[] = (Object.keys(INTERPRETATION_CATEGORIES) as InterpretationCategory[])
    .map((id) => ({
      id,
      ...INTERPRETATION_CATEGORIES[id],
      items: all
        .filter((i) => i.category === id)
        .map((i) => ({ id: i.id, number: i.number, date: i.date ? hebrewDate(i.date) : (i.published ?? null), title: i.title, summary: i.summary ?? null, regulations: regulationLabels(i) })),
    }))
    .filter((g) => g.items.length > 0);

  return (
    <div className="space-y-8">
      <Night />
      <PageBanner
        crumbs={
          <nav aria-label="פירורי לחם">
            <Link href="/law" className="inline-flex min-h-8 items-center text-sm text-brand-200 underline underline-offset-4">
              חוק החשמל ותקנותיו
            </Link>
          </nav>
        }
        title="פירושים לחוק החשמל"
        subtitle="החלטות ועדת הפירושים ופירושי מינהל החשמל לחוק ולתקנות, לפי נושאים, עם קישור לתקנה שעליה הם חלים."
        image={await siteImage("interpretations")} imageOf={{ kind: "banner", id: "interpretations" }}
        eyebrow={<span className="text-sm font-bold text-spark-300">ספרייה מקצועית</span>}
      />
      <InterpretationIndex groups={groups} />
      <aside className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm leading-relaxed text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
        <p className="font-bold">על הפירושים</p>
        <p className="mt-1">
          החלטות ועדת הפירושים נלקחו מ
          <a href={INTERPRETATIONS_IEC_URL} target="_blank" rel="noopener" className="underline">
            ארכיון החלטות ועדת הפירושים באתר המעגל של חברת החשמל
          </a>
          , והטקסט שלהן חולץ אוטומטית מהמסמכים שם ועשוי להכיל שגיאות העתקה. פירושי מינהל החשמל נלקחו מ
          <a href={INTERPRETATIONS_SOURCE_URL} target="_blank" rel="noopener" className="underline">
            עמוד הפירושים של מינהל החשמל ב־gov.il
          </a>
          . לכל פירוש מצורף קישור למסמך המקורי, שהוא הנוסח הקובע.
        </p>
      </aside>
    </div>
  );
}
