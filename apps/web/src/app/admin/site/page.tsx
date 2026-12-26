import { SectionHeading } from "@electricademy/ui";
import { EditText } from "@/components/manage/EditText";
import { adminMetadata, managersOnly } from "@/lib/adminPage";
import { siteTexts } from "@/lib/edits/catalog";
import { SITE_TEXTS, type SiteTextKey } from "@/lib/siteTexts";

export const dynamic = "force-dynamic";
export const generateMetadata = adminMetadata("טקסטים ופרטי האתר");

const GROUPS = {
  owner: { title: "פרטי בעל האתר", intro: "מופיעים במדיניות הפרטיות, בעמוד העוגיות ובהצהרת הנגישות. פרט שלא מולא מוצג שם בסוגריים." },
  home: { title: "טקסטים של דף הבית ועמודי הרשימות", intro: "אפשר להקליד ישר על הטקסט, אחרי לחיצה על העיפרון, כאן או בעמוד עצמו." },
  "flow-engine": { title: "עמוד המוצר Flow Engine", intro: "הטקסטים של /products/flow-engine." },
};

export default async function SitePage() {
  await managersOnly();
  const texts = await siteTexts();
  return (
    <div className="space-y-10">
      <SectionHeading level={1} title="טקסטים ופרטי האתר" />
      {(["owner", "home", "flow-engine"] as const).map((group) => (
        <section key={group} aria-labelledby={group}>
          <h2 id={group} className="text-xl font-bold">
            {GROUPS[group].title}
          </h2>
          <p className="mt-1 mb-3">{GROUPS[group].intro}</p>
          <dl className="divide-y divide-slate-200 rounded-2xl bg-white ring-1 ring-slate-200 dark:divide-slate-700 dark:bg-slate-900 dark:ring-slate-700">
            {(Object.keys(SITE_TEXTS) as SiteTextKey[])
              .filter((k) => SITE_TEXTS[k].group === group)
              .map((k) => (
                <div key={k} className="p-3">
                    <dt className="text-sm text-slate-600 dark:text-slate-400">{SITE_TEXTS[k].label}</dt>
                    <dd className="font-semibold">
                      <EditText kind="site" id={k} field="text">
                        {texts[k]}
                      </EditText>
                    </dd>
                </div>
              ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
