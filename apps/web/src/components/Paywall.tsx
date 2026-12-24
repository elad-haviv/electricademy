import Link from "next/link";
import { buttonClass, Card } from "@electricademy/ui";

export function Paywall({
  title = "תוכן למנויי Pro",
  message = "התוכן הזה זמין במנוי Pro, יחד עם מבחני תרגול, סימולטורים מתקדמים וכלי חישוב מקצועיים.",
  loggedIn,
  pricing = true,
  callbackUrl,
}: {
  title?: string;
  message?: string;
  loggedIn: boolean;
  /** Show the link to the pricing page (off when signing in is all that is needed). */
  pricing?: boolean;
  /** Path to come back to after signing in. */
  callbackUrl?: string;
}) {
  return (
    <Card className="flex flex-col items-center gap-3 py-10 text-center">
      <span className="text-4xl" aria-hidden>
        🔒
      </span>
      <h2 className="text-xl font-bold">{title}</h2>
      <p className="max-w-md text-slate-600 dark:text-slate-400">{message}</p>
      <div className="flex gap-2">
        {pricing && (
          <Link href="/pricing" className={buttonClass("primary")}>
            לפרטים על Pro
          </Link>
        )}
        {!loggedIn && (
          <Link href={callbackUrl ? `/login?callbackUrl=${encodeURIComponent(callbackUrl)}` : "/login"} className={buttonClass(pricing ? "secondary" : "primary")}>
            התחברות
          </Link>
        )}
      </div>
    </Card>
  );
}
