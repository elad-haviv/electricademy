import { Night } from "@/components/Night";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, Scale } from "lucide-react";
import { LEGISLATION, LEGISLATION_CATEGORIES, listInterpretations, OFFICIAL_REPOSITORY_URL, type LegislationCategory } from "@electricademy/content";
import { siteBanner } from "@/lib/edits/catalog";
import { PageBanner } from "@/components/PageBanner";
import { LawIndex, type LawIndexGroup } from "@/components/law/LawIndex";
import { getLawDoc } from "@/lib/law";

export const metadata: Metadata = {
  title: "חוק החשמל ותקנותיו",
  description: "חוק החשמל, התשי״ד-1954, ותקנות החשמל בנוסח משולב לקריאה: הארקות, מוליכים וכבלים, לוחות, מעגלים סופיים, מתקנים מיוחדים ורישוי.",
};

/** "תקנות החשמל (הארקות יסוד), התשמ"א-1981" → short title without the "(...)" wrapper, and the year. */
function splitTitle(title: string): { title: string; year: string | null } {
  const year = /(\d{4})\s*$/.exec(title)?.[1] ?? null;
  const short = title.replace(/^תקנות החשמל\s*\((.+)\)\s*,.*$/, "$1").replace(/,\s*[^,]*\d{4}\s*$/, "");
  return { title: short, year };
}

export default async function LawIndexPage() {
  const groups: LawIndexGroup[] = (Object.keys(LEGISLATION_CATEGORIES) as LegislationCategory[]).map((id) => ({
    id,
    ...LEGISLATION_CATEGORIES[id],
    items: LEGISLATION.filter((e) => e.category === id).map((e) => {
      const full = getLawDoc(e.slug)?.title ?? e.wikisourceTitle;
      return { slug: e.slug, ...splitTitle(full), summary: e.summary };
    }),
  }));

  return (
    <div className="space-y-8">
      <Night />
      <PageBanner
        title="חוק החשמל ותקנותיו"
        subtitle="החוק ו־22 תקנות החשמל בנוסח משולב, עם תוכן עניינים וקישור ישיר לכל סעיף ותקנה."
        {...(await siteBanner("law"))}
        eyebrow={<span className="text-sm font-bold text-spark-300">ספרייה מקצועית</span>}
      />
      <Link
        href="/law/interpretations"
        className="group flex items-center gap-4 rounded-2xl border-2 border-slate-900 bg-white p-5 transition-shadow hover:shadow-md dark:border-spark-400 dark:bg-slate-900"
      >
        <Scale className="size-8 shrink-0 text-amber-700 dark:text-spark-300" aria-hidden />
        <span className="flex-1">
          <span className="block font-black">פירושים לחוק החשמל ולתקנות</span>
          <span className="mt-1 block text-sm text-slate-600 dark:text-slate-400">
            החלטות ועדת הפירושים ופירושי מינהל החשמל, לפי נושאים ({listInterpretations().length}).
          </span>
        </span>
        <ChevronLeft className="size-5 shrink-0 text-amber-700 transition-transform group-hover:-translate-x-1 dark:text-spark-300" aria-hidden />
      </Link>
      <LawIndex groups={groups} />
      <aside className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm leading-relaxed text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
        <p className="font-bold">על הנוסח</p>
        <p className="mt-1">
          הנוסחים כאן הם נוסחים משולבים לנוחות הקריאה, מתוך{" "}
          <a href="https://he.wikisource.org/wiki/ספר_החוקים_הפתוח" target="_blank" rel="noopener" className="underline">
            ספר החוקים הפתוח בוויקיטקסט
          </a>{" "}
          (עריכה ועיצוב ברישיון CC BY-SA 4.0). הנוסח המחייב הוא הנוסח הרשמי שפורסם ברשומות. לנוסחים הרשמיים ראו את{" "}
          <a href={OFFICIAL_REPOSITORY_URL} target="_blank" rel="noopener" className="underline">
            מאגר התקנות הממשלתי ב־gov.il
          </a>
          .
        </p>
      </aside>
    </div>
  );
}
