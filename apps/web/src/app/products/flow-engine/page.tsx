import type { ReactNode } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Check, ChevronLeft, ExternalLink } from "lucide-react";
import { cn } from "@electricademy/ui";
import { FlowEngineMark, FlowEngineWidget } from "@/components/home/FlowEngineWidget";
import { SiteText } from "@/components/manage/EditText";
import { siteText } from "@/lib/edits/catalog";
import type { SiteTextKey } from "@/lib/siteTexts";
import { seesHidden } from "@/lib/visibility";

// Reads the owner's text changes on every request.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Flow Engine",
  description: "עורך תרשימים חד־קוויים וסימולטור רשת חשמל בעברית: שרטוט, מיתוג ותקלות, חישובי קצר ומפל מתח, ומסמכים מוכנים להדפסה.",
};

/*
 * The product page of Flow Engine. Everything it says was checked in the app itself, and the pictures are of the app
 * with its own sample projects: when the app changes, check the lists and take the pictures again.
 */

interface Feature {
  id: string;
  title: SiteTextKey;
  text: SiteTextKey;
  points: ReactNode[];
  image: { src: string; alt: string; width: number; height: number };
}

const FEATURES: Feature[] = [
  {
    id: "draw",
    title: "flow-engine.draw-title",
    text: "flow-engine.draw-text",
    points: ["סמלים לפי IEC, עם מתח, זרם נקוב ועקום ניתוק לכל רכיב", "כבלים עם סוג, חתך ואורך, שנכנסים לחישובים", "ייבוא קטלוג מוצרים ותצוגת מבנה הלוח"],
    image: { src: "/images/flow-engine/editor.webp", alt: "מצב העריכה: ספריית הרכיבים לצד תרשים חד־קווי של הזנה 22/0.4 קילו־וולט", width: 1600, height: 1279 },
  },
  {
    id: "calculate",
    title: "flow-engine.calc-title",
    text: "flow-engine.calc-text",
    points: [
      <>
        זרמי קצר לפי <bdi>IEC 60909</bdi>, ובדיקה מול כושר הניתוק של המפסק
      </>,
      "זרימת הספק ומפל מתח, ברשת רדיאלית וברשת מרושתת",
      "ניתוק אוטומטי, עמידות כבלים בקצר וסלקטיביות בין הגנות",
      "לחיצה על ערך בדוח מציגה את הנוסחה, הקלטים והמקורות",
    ],
    image: { src: "/images/flow-engine/calculations.webp", alt: "דוח חישובים: הנחות ושיטה, וטבלה עם מתח, זרם, מפל מתח וזרמי קצר לכל צומת", width: 1600, height: 1157 },
  },
  {
    id: "documents",
    title: "flow-engine.docs-title",
    text: "flow-engine.docs-text",
    points: ["פקודת מיתוג ותוכנית ניתוקים", "כתב כמויות, רשימת ציוד, טבלת מעגלים וטבלת כבלים", "דוח חישובים ומאזן עומסים", "סט שרטוטים ב־PDF וב־DXF, מ־A4 עד A0"],
    image: { src: "/images/flow-engine/switching-order.webp", alt: "טופס פקודת מיתוג עם פרטי העבודה וציוד הבטיחות הנדרש", width: 1528, height: 1294 },
  },
  {
    id: "airfield",
    title: "flow-engine.agl-title",
    text: "flow-engine.agl-text",
    points: ["ווסתי זרם קבוע (CCR) ומעגלים טוריים", "שנאי בידוד (SIT) וגופי תאורה לאורך הלולאה", "הכנסת תקלות ותרגילי איתור"],
    image: { src: "/images/flow-engine/airfield.webp", alt: "סימולציה של שני מעגלי תאורת מסלול עם ווסתי זרם קבוע ושנאי בידוד", width: 1600, height: 1279 },
  },
];

const SHOT = "overflow-hidden rounded-2xl border border-slate-700 bg-slate-950 shadow-xl";

export default async function FlowEnginePage() {
  const [appUrl, manages] = await Promise.all([siteText("flow-engine.app-url"), seesHidden()]);
  return (
    <div className="space-y-16 lg:space-y-24">
      <header className="on-dark overflow-hidden rounded-3xl bg-[#0d1a4a] px-5 pt-8 text-white sm:px-10 sm:pt-12">
        <nav aria-label="מיקום באתר" className="mb-6 text-sm text-brand-100">
          <Link href="/products" className="hover:underline">
            מוצרים
          </Link>
        </nav>
        <div className="flex items-center gap-3">
          <FlowEngineMark className="size-11 shrink-0" />
          <p dir="ltr" className="text-2xl font-extrabold tracking-tight">
            Flow <span className="text-blue-300">Engine</span>
          </p>
        </div>
        <h1 className="mt-5 max-w-4xl text-3xl leading-tight text-balance font-black tracking-tight sm:text-5xl">
          <SiteText k="flow-engine.title" />
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-brand-100">
          <SiteText k="flow-engine.intro" />
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <a href={appUrl} target="_blank" rel="noopener" className="inline-flex items-center gap-2 rounded-2xl bg-white px-6 py-3 font-bold text-[#0d1a4a] transition-colors hover:bg-brand-100">
            <span>
              פתיחת <bdi>Flow Engine</bdi>
            </span>
            <ExternalLink className="size-4" aria-label="נפתח בלשונית חדשה" />
          </a>
          <a href="#demo" className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-white/30 px-6 py-3 font-bold transition-colors hover:bg-white/10">
            נסו את ההדגמה
            <ChevronLeft className="size-4" aria-hidden />
          </a>
        </div>
        {manages && (
          <p className="mt-3 text-sm text-brand-100">
            הכפתור פותח את <SiteText k="flow-engine.app-url" />
          </p>
        )}
        <div className="relative mt-8 aspect-[4/3] overflow-hidden rounded-t-2xl border border-b-0 border-slate-600 bg-slate-950 shadow-2xl sm:mt-10 sm:aspect-[16/10]">
          <Image
            src="/images/flow-engine/simulation.webp"
            alt="Flow Engine במצב סימולציה: קצר בעומס המשרדים, מפסק Q2 נשמט, ושאר המעגלים ממשיכים לעבוד"
            fill
            sizes="(min-width: 1280px) 1200px, 100vw"
            className="object-cover object-left-top"
            priority
          />
        </div>
      </header>

      <section id="demo" aria-labelledby="demo-title" className="grid scroll-mt-24 items-center gap-8 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <h2 id="demo-title" className="text-3xl font-extrabold tracking-tight">
            <SiteText k="flow-engine.demo-title" />
          </h2>
          <p className="mt-3 text-lg">
            <SiteText k="flow-engine.demo-text" />
          </p>
          <Points items={["פותחים וסוגרים מפסקים ורואים מה נשאר תחת מתח", "יוצרים קצר בעומס ורואים איזה מפסק נשמט", "כל פעולה נרשמת ביומן המיתוגים"]} />
        </div>
        <div className="min-w-0 lg:col-span-7">
          <FlowEngineWidget onOwnPage />
        </div>
      </section>

      {FEATURES.map((f, i) => (
        <section key={f.id} aria-labelledby={f.id} className="grid items-center gap-8 lg:grid-cols-12">
          <div className={cn("lg:col-span-5", i % 2 === 0 && "lg:order-2")}>
            <h2 id={f.id} className="text-3xl font-extrabold tracking-tight">
              <SiteText k={f.title} />
            </h2>
            <p className="mt-3 text-lg">
              <SiteText k={f.text} />
            </p>
            <Points items={f.points} />
          </div>
          <div className={cn("min-w-0 lg:col-span-7", SHOT)}>
            <Image {...f.image} alt={f.image.alt} sizes="(min-width: 1024px) 720px, 100vw" className="h-auto w-full" />
          </div>
        </section>
      ))}

      <section aria-labelledby="more" className="rounded-3xl bg-white p-6 ring-1 ring-slate-200 sm:p-10 dark:bg-slate-900 dark:ring-slate-700">
        <h2 id="more" className="text-2xl font-extrabold tracking-tight">
          איך עובדים איתו
        </h2>
        <dl className="mt-5 grid gap-x-10 gap-y-6 md:grid-cols-3">
          <Fact title="איפה הוא רץ">בדפדפן, כתוכנה ניידת ל־Windows, או כקובץ אחד שנפתח גם בלי אינטרנט. בדפדפן נרשמים, והכניסה נפתחת אחרי אישור.</Fact>
          <Fact title="איפה נשמרת העבודה">במחשב, בקובץ או בענן. בענן נשמרות 50 הגרסאות האחרונות, ואפשר לשתף בקישור ולעבוד בצוות.</Fact>
          <Fact title="איך מתחילים">שלושה פרויקטים לדוגמה וסיור מודרך: הזנה רדיאלית, גיבוי גנרטור ותאורת מסלול.</Fact>
        </dl>
        <p className="mt-8 border-t border-slate-200 pt-5 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-400">
          <SiteText k="flow-engine.note" />
        </p>
      </section>
    </div>
  );
}

function Points({ items }: { items: ReactNode[] }) {
  return (
    <ul className="mt-5 space-y-2.5">
      {items.map((item, i) => (
        <li key={i} className="flex gap-2.5">
          <Check className="mt-1 size-4 shrink-0 text-brand-600 dark:text-brand-300" aria-hidden />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function Fact({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <dt className="font-bold">{title}</dt>
      <dd className="mt-1 text-slate-600 dark:text-slate-400">{children}</dd>
    </div>
  );
}
