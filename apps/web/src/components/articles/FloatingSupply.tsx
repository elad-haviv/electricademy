import Image from "next/image";
import { bodyCurrent, firstFaultCurrent } from "@/lib/floatingSupply";

/** The way back that the capacitance gives to the current of someone who touches a phase. */
export function FloatingSupplyPath() {
  return (
    <figure className="my-6">
      <Image
        src="/images/articles/floating-supply-path.webp"
        alt="שנאי שאינו מחובר לאדמה מזין שלושה מופעים, L1, L2 ו-L3. בין כל מופע לגוף המתקן מצויר סמל של קבל, שמייצג את הקיבוליות ביניהם. אדם שעומד על גוף המתקן נוגע ב-L1. קו אדום מראה את הזרם: מהשנאי ב-L1 אל היד, דרך הגוף אל הרגליים, לאורך גוף המתקן, ודרך הקיבוליות של L2 ו-L3 בחזרה אל השנאי."
        width={1600}
        height={919}
        sizes="(min-width: 768px) 768px, 100vw"
        className="!my-0 h-auto w-full rounded-xl border border-slate-200 bg-white dark:border-slate-700"
      />
      <figcaption>
        <p className="font-bold">המעגל שנסגר בלי הארקת שיטה</p>
        <ol>
          <li>הזרם יוצא מהשנאי ומגיע דרך <bdi>L1</bdi> אל היד.</li>
          <li>הוא עובר בגוף האדם, מהיד אל הרגליים.</li>
          <li>הוא ממשיך בגוף המתכתי של המתקן, הפס הירוק.</li>
          <li>הוא חוזר אל השנאי דרך הקיבוליות שבין <bdi>L2</bdi> ו־<bdi>L3</bdi> לאדמה.</li>
        </ol>
        <p>
          ה־<bdi>X</bdi> מתחת לשנאי מסמן שאין הארקת שיטה. הקבלים במסגרת הצהובה הם סמל, ולא רכיבים שמישהו חיבר שם: כל אחד מהם
          מייצג את כל הקיבוליות שבין מופע אחד לאדמה ולגוף המתקן, של הכבלים, של הציוד ושל המסננים. הסמל האפור שייך
          ל־<bdi>L1</bdi>, המופע שבו נוגעים, ולכן הזרם שחוזר מהאדם אינו עובר בו.
        </p>
      </figcaption>
    </figure>
  );
}

/** A real monitor, from Wikimedia Commons. The licence requires the credit and the link to stay with the picture. */
export function InsulationMonitorPhoto() {
  return (
    <figure className="my-6 flex flex-col items-center gap-4 sm:flex-row">
      <Image
        src="/images/articles/insulation-monitor-hakel.webp"
        alt="משגוח בידוד בלוח חשמל, ועליו נורה ירוקה דולקת. הכיתוב באנגלית: Insulation Monitoring Device, HIG99, Green on, IMD connected to the IT network."
        width={330}
        height={457}
        className="!my-0 h-auto w-56 shrink-0 rounded-xl border border-slate-200 dark:border-slate-700"
      />
      <figcaption>
        <p>
          <strong>משגוח בידוד בלוח.</strong> הנורה הירוקה אומרת, לפי הכיתוב שלידה, שהמשגוח מחובר לרשת הצפה. היא אינה אומרת
          שמותר לגעת במופע.
        </p>
        <p className="text-sm">
          צילום:{" "}
          <a href="https://commons.wikimedia.org/wiki/File:IMD_hakel.jpg">
            <bdi>Mattesák, Wikimedia Commons</bdi>
          </a>
          , ברישיון{" "}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/">
            <bdi>CC BY-SA 4.0</bdi>
          </a>
          . התמונה הוקטנה.
        </p>
      </figcaption>
    </figure>
  );
}

/** Current against capacitance, computed when the page is rendered. */
export function FloatingSupplyTable() {
  return (
    <div role="group" aria-label="זרם לפי קיבוליות" tabIndex={0} className="my-6 overflow-x-auto">
      <table>
        <thead>
          <tr>
            <th>קיבוליות לכל מופע</th>
            <th>זרם בחיבור ישיר של מופע לגוף המתקן</th>
            <th>זרם דרך אדם</th>
          </tr>
        </thead>
        <tbody>
          {[0.02, 0.05, 0.1, 0.14, 0.5, 1, 2].map((c) => (
            <tr key={c}>
              <td><bdi dir="ltr">{c} µF</bdi></td>
              <td><bdi dir="ltr">{Math.round(firstFaultCurrent(c))} mA</bdi></td>
              <td><bdi dir="ltr">{Math.round(bodyCurrent(c))} mA</bdi></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
