import Link from "next/link";
import { buttonClass } from "@electricademy/ui";
import { signOutAction } from "@/lib/actions";
import { canManage, getSessionUser, getViewMode, isEditing } from "@/lib/session";
import { countAttention } from "@/lib/edits/info";
import { ManageMenu } from "./manage/ManageBar";
import { NAV_ITEMS } from "./nav";
import { Logo } from "./Logo";

export async function SiteHeader() {
  const user = await getSessionUser().catch(() => null);
  const manages = (await canManage()) && !(await getViewMode());
  return (
    <header data-site-chrome className="sticky top-0 z-30 border-b border-slate-200 bg-white/85 backdrop-blur dark:border-slate-800 dark:bg-slate-950/85">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 lg:gap-6">
        <Logo />
        <nav className="hidden flex-1 items-center gap-0.5 md:flex" aria-label="ניווט ראשי">
          {NAV_ITEMS.map((item) => (
            <Link key={item.href} href={item.href} className={buttonClass("ghost", "px-3 whitespace-nowrap md:max-lg:px-1.5!")}>
              {/* Between the phone's tab bar and lg there is no room for the long names. */}
              <span className="lg:hidden">{item.short}</span>
              <span className="max-lg:hidden">{item.label}</span>
            </Link>
          ))}
          <Link href="/law" className={buttonClass("ghost", "hidden px-3 whitespace-nowrap lg:inline-flex")}>
            חוק ותקנות
          </Link>
          <Link href="/products" className={buttonClass("ghost", "hidden px-3 whitespace-nowrap xl:inline-flex")}>
            מוצרים
          </Link>
        </nav>
        <div className="ms-auto flex items-center gap-2">
          {user ? (
            <>
              <Link href="/dashboard" className={buttonClass("secondary", "whitespace-nowrap")}>
                האזור שלי
              </Link>
              {manages ? (
                <ManageMenu editing={await isEditing()} attention={await countAttention()} />
              ) : (
                <form action={signOutAction} className="hidden sm:block">
                  <button className={buttonClass("ghost")}>יציאה</button>
                </form>
              )}
            </>
          ) : (
            <>
              <Link href="/pricing" className={buttonClass("ghost", "hidden sm:inline-flex")}>
                מחירים
              </Link>
              <Link href="/login" className={buttonClass("primary")}>
                התחברות
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
