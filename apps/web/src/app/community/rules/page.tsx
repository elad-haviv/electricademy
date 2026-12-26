import Link from "next/link";
import type { Metadata } from "next";
import { cn } from "@electricademy/ui";
import { sheet } from "@/components/community/styles";
import { APPEAL_DAYS } from "@/lib/community/labels";

export const metadata: Metadata = { title: "כללי הקהילה" };

const RULES = [
  ["בטיחות קודמת לכול", "התשובות כאן הן ללימוד. הן לא מחליפות חשמלאי בעל רישיון מתאים, ואין לבצע לפיהן עבודה בחשמל. בסכנה מיידית מתרחקים ומתקשרים: 103 חברת החשמל, 102 כבאות והצלה, 101 מד״א."],
  ["לא מציעים קיצורי דרך מסוכנים", "לא מסבירים איך לעקוף הגנות, ולא מציעים לעבוד במתח בלי הסמכה מתאימה."],
  ["מכבדים", "מתווכחים על הטענה ולא על האדם. כולם התחילו פעם מאפס, ואין שאלות טיפשיות."],
  ["שומרים על פרטיות", "לא מפרסמים טלפון, כתובת, שם של בית ספר או פרטים של אנשים אחרים. אפשר לכתוב בכינוי."],
  ["כותבים על סמך מה", "תקנה, חישוב או ניסיון מהשטח. לא בטוחים? כתבו שאתם לא בטוחים."],
  ["בלי פרסומות וספאם", "ובלי להעתיק חומר שמוגן בזכויות יוצרים. ציטוט קצר עם המקור הוא בסדר."],
] as const;

const h2 = "text-xl font-bold";
const list = "list-disc space-y-2 ps-5";

export default function RulesPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/community" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-700 dark:text-brand-300">
        → חזרה לקהילה
      </Link>
      <article className={cn(sheet, "mt-1 space-y-8 p-5 leading-7 lg:p-10")}>
        <h1 className="text-2xl font-extrabold lg:text-3xl">כללי הקהילה</h1>
        <ol className="list-decimal space-y-4 ps-5 marker:font-bold">
          {RULES.map(([title, text]) => (
            <li key={title}>
              <b>{title}.</b> {text}
            </li>
          ))}
        </ol>
        <section className="space-y-3">
          <h2 className={h2}>איך אנחנו מנהלים את הקהילה</h2>
          <ul className={list}>
            <li>
              <b>מנהל ערך הודעה של מישהו?</b> מתחת להודעה כתוב שמנהל האתר ערך אותה, מתי ולמה. הנוסח המקורי גלוי רק לכותב ולמנהלי האתר, כי לפעמים הוסרו ממנו פרטים אישיים או עצה מסוכנת.
            </li>
            <li>
              <b>מנהל הסתיר תגובה?</b> במקומה כתוב שהיא הוסתרה ולמה. דיון שהוסתר יורד מהרשימה, ומי שמגיע אליו בקישור רואה שהוא הוסתר. ספאם מוסר בלי סימון.
            </li>
            <li>
              <b>מנהל שינה כותרת, העביר נושא או נעל דיון?</b> גם זה כתוב בדיון.
            </li>
            <li>הכותב מקבל התראה באתר על כל פעולה כזאת, ויכול לערער פעם אחת על עריכה, הסתרה, נעילה או השעיה, בתוך {APPEAL_DAYS} יום. נבדוק שוב ונענה.</li>
            <li>מי שפוגע בכללים שוב ושוב עלול לאבד לזמן מה את האפשרות לכתוב. הקריאה והלימוד נשארים פתוחים. ההשעיה לא מוצגת לאחרים.</li>
            <li>כותב שעורך את ההודעה של עצמו מסומן ב&quot;נערך על ידי הכותב&quot;, מלבד תיקון בדקות הראשונות, לפני שמישהו ענה.</li>
          </ul>
        </section>
        <section className="space-y-3">
          <h2 className={h2}>ראיתם משהו לא בסדר?</h2>
          <p>
            פתחו את תפריט שלוש הנקודות של ההודעה ובחרו &quot;דיווח למנהל&quot;. הכותב לא יודע מי דיווח, ואתם מקבלים התראה כשבדקנו. כשהדיווח הוא על עצה מסוכנת, מעל ההודעה מופיעה מיד בקשה לא לפעול לפיה.
          </p>
        </section>
        <section className="space-y-3">
          <h2 className={h2}>&quot;התשובה שעזרה&quot;</h2>
          <p>מי שפתח את הדיון יכול לסמן תשובה שעזרה לו. הסימון אומר שהיא עזרה, ולא שאיש מקצוע בדק אותה.</p>
        </section>
      </article>
    </div>
  );
}
