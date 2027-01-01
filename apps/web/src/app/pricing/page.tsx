import Link from "next/link";
import { PageHead } from "@/components/PageHead";
import { Night } from "@/components/Night";
import type { Metadata } from "next";
import { PRICING } from "@electricademy/auth";
import { Badge, Button, buttonClass, Card } from "@electricademy/ui";
import { startCheckout } from "@/lib/actions";

// Reads the database / session on every request.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "מחירים" };

const FREE = ["מסלול יסודות ומסלול בגרות", "מאמרים וחדשות", "השתתפות בקהילה", "מחשבוני בסיס", "סימולטורים פתוחים"];
const PRO = ["כל מה שיש בחינם", "מסלולי הנדסאים, תואר ואנשי מקצוע", "מבחני תרגול ובנק שאלות", "מחשבונים מקצועיים", "כל הסימולטורים"];

export default async function PricingPage({ searchParams }: { searchParams: Promise<{ checkout?: string }> }) {
  const { checkout } = await searchParams;
  const monthly = PRICING.find((p) => p.sku === "pro_monthly")!;
  const yearly = PRICING.find((p) => p.sku === "pro_yearly")!;
  return (
    <>
      <Night />
      <PageHead className="mb-8" scene="site" title="מחירים" subtitle="מתחילים בחינם. משדרגים כשרוצים להעמיק." />
      {checkout === "unavailable" && (
        <p role="status" className="mb-6 rounded-xl bg-amber-50 p-4 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          הסליקה עדיין לא פעילה. אנחנו בשלב ההשקה, ונעדכן כשמנויי Pro ייפתחו.
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="flex flex-col">
          <h2 className="text-xl font-bold">חינם</h2>
          <p className="mt-1 text-3xl font-extrabold">₪0</p>
          <ul className="mt-4 space-y-2 text-sm">
            {FREE.map((f) => (
              <li key={f}>✓ {f}</li>
            ))}
          </ul>
          <p className="mt-auto pt-6">
            <Link href="/tracks" className={buttonClass("secondary", "min-h-11")}>
              מתחילים בחינם
            </Link>
          </p>
        </Card>
        <Card className="flex flex-col border-t-4 border-spark-400">
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold">Pro</h2>
            <Badge tone="pro">מומלץ</Badge>
          </div>
          <p className="mt-1 text-3xl font-extrabold">
            ₪{monthly.priceIls}
            <span className="text-base font-medium text-slate-500 dark:text-slate-400"> / חודש</span>
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400">או ₪{yearly.priceIls} לשנה</p>
          <ul className="mt-4 space-y-2 text-sm">
            {PRO.map((f) => (
              <li key={f}>✓ {f}</li>
            ))}
          </ul>
          <div className="mt-auto flex gap-2 pt-6">
            <form action={startCheckout}>
              <input type="hidden" name="sku" value="pro_monthly" />
              <Button variant="spark" className="min-h-11">מנוי חודשי</Button>
            </form>
            <form action={startCheckout}>
              <input type="hidden" name="sku" value="pro_yearly" />
              <Button variant="secondary" className="min-h-11">מנוי שנתי</Button>
            </form>
          </div>
        </Card>
      </div>
      <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">
        מוצרים כמו סימולטור בחינות הרישוי ו־Flow Engine נמכרים בנפרד. המחירים להמחשה ויעודכנו לקראת ההשקה.
      </p>
    </>
  );
}
