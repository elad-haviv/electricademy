import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { Button, Card } from "@electricademy/ui";
import { enabledProviders } from "@/auth";
import { EmailCodeForm } from "@/components/EmailCodeForm";
import { signInWith } from "@/lib/actions";
import { LOGIN_CODE_COOKIE, readLoginCookie } from "@/lib/loginCookie";
import { getSessionUser } from "@/lib/session";

// Reads the database / session on every request.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "התחברות או הרשמה" };

const inputClass =
  "w-full rounded-xl bg-white px-3 py-2 ring-1 ring-control outline-none focus:ring-2 focus:ring-brand-600 dark:bg-slate-950 dark:ring-control-dark dark:focus:ring-brand-300";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string; error?: string }> }) {
  const { callbackUrl = "/dashboard", error } = await searchParams;
  if (await getSessionUser()) redirect("/dashboard");
  const none = !enabledProviders.google && !enabledProviders.email && !enabledProviders.dev && !enabledProviders.preview;

  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-2 text-3xl font-extrabold">התחברות או הרשמה</h1>
      <p className="mb-6 text-slate-600 dark:text-slate-400">הצטרפו כדי לשמור התקדמות, להשתתף בקהילה ולקבל גישה לתכנים נוספים.</p>
      <Card className="space-y-6">
        {error === "use-code" && (
          <p role="alert" className="text-sm font-semibold text-rose-800 dark:text-rose-200">
            כבר יש חשבון עם הכתובת הזאת. היכנסו אליו עם קוד לאימייל.
          </p>
        )}
        {enabledProviders.google && (
          <form action={signInWith}>
            <input type="hidden" name="provider" value="google" />
            <input type="hidden" name="callbackUrl" value={callbackUrl} />
            <Button variant="secondary" className="min-h-12 w-full text-base">
              המשך עם Google
            </Button>
          </form>
        )}
        {enabledProviders.google && enabledProviders.email && (
          <p className="flex items-center gap-3 text-sm text-slate-600 before:h-px before:flex-1 before:bg-slate-200 after:h-px after:flex-1 after:bg-slate-200 dark:text-slate-400 dark:before:bg-slate-700 dark:after:bg-slate-700">או</p>
        )}
        {enabledProviders.email && <EmailCodeForm callbackUrl={callbackUrl} waiting={readLoginCookie((await cookies()).get(LOGIN_CODE_COOKIE)?.value)?.email ?? null} />}
        {enabledProviders.dev && (
          <form action={signInWith} className="space-y-3 rounded-xl border border-dashed border-amber-400 p-4">
            <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">מצב פיתוח: התחברות ללא סיסמה</p>
            <input type="hidden" name="provider" value="dev" />
            <input type="hidden" name="callbackUrl" value={callbackUrl} />
            <input type="email" name="email" required placeholder="dev@example.com" dir="ltr" className={inputClass} aria-label="אימייל" />
            <Button className="w-full">כניסה</Button>
          </form>
        )}
        {enabledProviders.preview && (
          <form action={signInWith} className="space-y-3">
            <p className="text-sm font-semibold">אתר ניסיון: כניסת בודקים</p>
            {error && error !== "use-code" && (
              <p role="alert" className="text-sm font-bold text-rose-800 dark:text-rose-200">
                הכניסה לא הצליחה. בדקו את האימייל ואת הקוד.
              </p>
            )}
            <input type="hidden" name="provider" value="preview" />
            <input type="hidden" name="callbackUrl" value={callbackUrl} />
            <input type="email" name="email" required placeholder="name@example.com" dir="ltr" className={inputClass} aria-label="אימייל" />
            <input type="password" name="code" required placeholder="קוד הבודקים" autoComplete="current-password" className={inputClass} aria-label="קוד הבודקים" />
            <Button className="w-full">כניסה</Button>
          </form>
        )}
        {none && <p className="text-sm text-slate-500 dark:text-slate-400">לא הוגדרו שיטות התחברות. ראו את הקובץ ‎.env.example.</p>}
      </Card>
    </div>
  );
}
