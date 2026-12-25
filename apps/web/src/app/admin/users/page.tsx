import { count, desc, eq, ilike, inArray, or } from "drizzle-orm";
import { SectionHeading } from "@electricademy/ui";
import { getDb, listActivePlans, MANUAL_PROVIDER, users } from "@electricademy/db";
import { ProButton } from "@/components/manage/ProButton";
import { manageButtonClass, manageField } from "@/components/manage/styles";
import { adminMetadata, managersOnly } from "@/lib/adminPage";

export const dynamic = "force-dynamic";
export const generateMetadata = adminMetadata("משתמשים");

const LIMIT = 50;

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await managersOnly();
  const { q } = await searchParams;
  const words = (typeof q === "string" ? q : "").trim().slice(0, 100);
  const pattern = `%${words.replace(/[%_\\]/g, "\\$&")}%`;
  const db = getDb();
  const plans = (await listActivePlans(db)).filter((p) => p.plan === "pro" && p.email);
  const columns = { id: users.id, name: users.name, email: users.email, role: users.role, xp: users.xp };
  const withPro = plans.map((p) => p.email!);
  const [rows, [total]] = await Promise.all([
    words
      ? db.select(columns).from(users).where(or(ilike(users.name, pattern), ilike(users.email, pattern))).limit(LIMIT)
      : db
          .select(columns)
          .from(users)
          .where(withPro.length ? or(eq(users.role, "admin"), inArray(users.email, withPro)) : eq(users.role, "admin"))
          .orderBy(desc(users.role))
          .limit(LIMIT),
    db.select({ n: count() }).from(users),
  ]);
  return (
    <>
      <SectionHeading level={1} title="משתמשים" subtitle={`${total?.n ?? 0} חשבונות רשומים. כאן נותנים ומבטלים Pro ידנית. מינוי מנהל נעשה רק מהשרת.`} />
      <form className="mb-6 flex gap-2">
        <input type="search" name="q" defaultValue={words} aria-label="חיפוש לפי שם או מייל" placeholder="חיפוש לפי שם או מייל" className={manageField} />
        <button className={manageButtonClass("solid")}>חיפוש</button>
      </form>
      <h2 className="mb-3 text-lg font-bold">{words ? "תוצאות" : "מנהלים ומנויי Pro"}</h2>
      <ul className="divide-y divide-slate-200 rounded-2xl bg-white ring-1 ring-slate-200 dark:divide-slate-700 dark:bg-slate-900 dark:ring-slate-700">
        {rows.map((u) => {
          const mine = plans.filter((p) => p.email === u.email);
          const paid = mine.some((p) => ![MANUAL_PROVIDER, "grant"].includes(p.provider));
          return (
            <li key={u.id} className="flex flex-wrap items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{u.name ?? "בלי שם"}</p>
                <p className="truncate text-sm text-slate-600 dark:text-slate-400">
                  <bdi>{u.email ?? "בלי מייל"}</bdi>
                  {u.role === "admin" && " · מנהל"}
                  {mine.length > 0 && ` · Pro ${paid ? "בתשלום" : "שניתן ידנית"}`}
                </p>
              </div>
              {u.email && !paid && <ProButton email={u.email} name={u.name ?? u.email} on={mine.length > 0} />}
            </li>
          );
        })}
        {rows.length === 0 && <li className="p-6 text-center">לא נמצא חשבון כזה. מי שעוד לא התחבר לאתר לא מופיע כאן.</li>}
      </ul>
    </>
  );
}
