import { Bookmark, ChevronLeft, Library } from "lucide-react";
import { Night } from "@/components/Night";
import Link from "next/link";
import type { Metadata } from "next";
import { Badge, buttonClass, Card } from "@electricademy/ui";
import { EXAM_LEVELS, EXAM_TOPICS, type ExamLevel, type ExamTopic } from "@electricademy/content";
import { siteBanner } from "@/lib/edits/catalog";
import { PageBanner } from "@/components/PageBanner";
import { LawCallout } from "@/components/law/LawCallout";
import { bankSummary, EXAM_SIZE } from "@/lib/licenseExam";
import { getSessionUser } from "@/lib/session";

// Shows a sign-up call to action to guests.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "סימולטור בחינות רישוי חשמלאים",
  description: "סימולציית בחינה, תרגול לפי נושא ועיון בכל שאלות המאגר הרשמי לבחינות הרישוי בחשמל: טכנאים, הנדסאים ומהנדסים.",
};

const OFFICIAL_PAGE = "https://www.gov.il/he/pages/electricity-questions";

export default async function LicenseExamPage() {
  const { meta, perLevel, perTopic, keyed } = bankSummary();
  const user = await getSessionUser().catch(() => null);
  const topics = (Object.keys(EXAM_TOPICS) as ExamTopic[]).filter((t) => perTopic[t] > 0).sort((a, b) => perTopic[b] - perTopic[a]);
  const box = "group relative rounded-2xl bg-slate-900 p-6 transition hover:energized";
  const published = meta.published ? new Date(meta.published).toLocaleDateString("he-IL", { month: "long", year: "numeric" }) : null;
  return (
    <div className="space-y-8">
      <Night />
      <PageBanner
        tall
        strip={
          <dl className="site-width mx-auto grid grid-cols-2 gap-x-12 gap-y-4 px-4 py-4 sm:flex">
            {[
              [meta.count, "שאלות במאגר"],
              [keyed, "עם תשובה והסבר"],
              [topics.length, "נושאים"],
              [EXAM_SIZE, "שאלות בבחינה"],
            ].map(([n, what]) => (
              <div key={what} className="flex flex-col-reverse">
                <dt className="text-sm text-brand-100">{what}</dt>
                <dd className="text-2xl font-black tabular-nums">{n!.toLocaleString("he-IL")}</dd>
              </div>
            ))}
          </dl>
        }
        title="סימולטור בחינות רישוי חשמלאים"
        subtitle="מתכוננים לבחינת הרישוי על השאלות של המאגר הרשמי: חשמלאי טכנאי, הנדסאי ומהנדס."
        {...(await siteBanner("license-exam"))}
        eyebrow={
          <span className="flex flex-wrap gap-2">
            <Badge tone="pro">בטא</Badge>
            {meta.version && <Badge tone="brand">מאגר גרסה {meta.version}{published && ` · ${published}`}</Badge>}
          </span>
        }
      >
        <Link
          href={user ? "/license-exam/exam" : `/login?callbackUrl=${encodeURIComponent("/license-exam/exam")}`}
          className={buttonClass("spark", "mt-3 min-h-13 self-start px-7 text-lg!")}
        >
          {user ? "להתחיל בחינה" : "הרשמה חינמית והתחלה"}
        </Link>
        {!user && <p className="text-sm text-brand-100">הסימולטור פתוח למשתמשים רשומים. ההרשמה חינמית.</p>}
      </PageBanner>

      <section aria-labelledby="levels">
        <h2 id="levels" className="text-3xl font-black">
          סימולציית בחינה
        </h2>
        <p className="mt-2 max-w-2xl text-lg text-slate-300">{EXAM_SIZE} שאלות, 3.5 שעות וציון עובר 80, כמו בבחינה האמיתית. בוחרים רישיון, והשעון מתחיל רק כשאתם מוכנים.</p>
        <ul className="mt-5 grid gap-4 md:grid-cols-3">
          {(Object.keys(EXAM_LEVELS) as ExamLevel[]).map((l) => (
            <li key={l} className={box}>
              <h3 className="text-2xl font-black">
                <Link href={`/license-exam/exam?level=${l}`} className="after:absolute after:inset-0 after:rounded-2xl">
                  {EXAM_LEVELS[l].title}
                </Link>
              </h3>
              <p className="mt-1 text-slate-300">{perLevel[l].toLocaleString("he-IL")} שאלות מתאימות במאגר</p>
              <p aria-hidden className="mt-5 flex items-center gap-1 font-bold text-brand-300">
                להכנת בחינה <ChevronLeft className="size-5 transition group-hover:-translate-x-1" />
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-slate-400">המאגר מסמן אילו שאלות מיועדות למהנדסים בלבד ואילו למהנדסים והנדסאים בלבד; כל השאר יכולות להופיע בכל הבחינות.</p>
      </section>

      <div className="grid gap-10 pt-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-12">
        <section aria-labelledby="topics">
          <h2 id="topics" className="text-3xl font-black">
            תרגול לפי נושא
          </h2>
          <p className="mt-2 text-lg text-slate-300">שאלה אחר שאלה, עם התשובה וההסבר מיד אחרי שבוחרים.</p>
          <ul className="mt-4 grid gap-x-8 sm:grid-cols-2">
            {topics.map((t) => (
              <li key={t} className="group relative border-b border-slate-800 py-3.5">
                <p className="flex justify-between gap-3">
                  <Link href={`/license-exam/practice?topic=${t}`} className="font-bold after:absolute after:inset-0 group-hover:text-spark-300">
                    {EXAM_TOPICS[t].title}
                  </Link>
                  <span className="text-slate-300 tabular-nums">{perTopic[t]}</span>
                </p>
                <div aria-hidden className="mt-2 h-1 rounded-full bg-slate-800">
                  <div className="h-full rounded-full bg-brand-500" style={{ width: `${(perTopic[t] / perTopic[topics[0]!]) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-slate-400">הסיווג לנושאים נעשה אוטומטית לפי תוכן השאלה, ולא מופיע במאגר הרשמי.</p>
        </section>
        <div className="grid content-start gap-4 sm:grid-cols-2 lg:grid-cols-1">
          {[
            { href: "/license-exam/practice?source=bookmarks", icon: Bookmark, title: "השאלות ששמרתם", text: "חוזרים על השאלות שסימנתם לחזרה." },
            { href: "/license-exam/browse", icon: Library, title: "עיון במאגר", text: "כל השאלות, עם חיפוש וסינון לפי נושא ורישיון." },
          ].map((m) => (
            <section key={m.href} className={box}>
              <m.icon className="size-8 text-brand-300" aria-hidden />
              <h2 className="mt-3 text-xl font-black">
                <Link href={m.href} className="after:absolute after:inset-0 after:rounded-2xl">
                  {m.title}
                </Link>
              </h2>
              <p className="mt-1 text-slate-300">{m.text}</p>
            </section>
          ))}
        </div>
      </div>

      <Card className="space-y-2 text-sm">
        <h2 className="text-lg font-bold">על המאגר</h2>
        <p>
          השאלות לקוחות מ&quot;מאגר שאלות לבחינות רישוי בחשמל לטכנאים, הנדסאים ומהנדסים&quot; של משרד העבודה, כפי שפורסם ב
          <a href={OFFICIAL_PAGE} target="_blank" rel="noopener" className="font-semibold text-brand-700 underline dark:text-brand-300">
            אתר gov.il
          </a>
          . לפי המשרד, השאלות בבחינה מבוססות על המאגר, אך הניסוח, המספרים והנתונים בבחינה עשויים להיות שונים.
        </p>
        <p>
          המאגר הרשמי מתפרסם ללא תשובות.{" "}
          {keyed > 0
            ? `ל־${keyed.toLocaleString("he-IL")} שאלות הוספנו תשובה עם הסבר, הפניה לסעיף בתקנות או חישוב מפורט. התשובות נוסחו בעזרת בינה מלאכותית ועדיין לא נבדקו כולן על ידי חשמלאי מוסמך, ולכן ליד כל אחת מופיעה רמת ודאות. מצאתם טעות? כתבו בדיון על השאלה.`
            : "אנחנו מוסיפים תשובות מאומתות בהדרגה; עד אז הסימולטור מציג את התשובות שבחרתם לבדיקה עצמית."}
        </p>
      </Card>

      <LawCallout title="תשובות נמצאות בתקנות" />
    </div>
  );
}
