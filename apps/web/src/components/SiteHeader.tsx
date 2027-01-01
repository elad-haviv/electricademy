import Link from "next/link";
import { House, LogOut } from "lucide-react";
import { buttonClass } from "@electricademy/ui";
import { signOutAction } from "@/lib/actions";
import { canManage, getSessionUser, getViewMode } from "@/lib/session";
import { countAttention } from "@/lib/edits/info";
import { Bell } from "./community/Bell";
import { headerIconClass } from "./headerIcon";
import { ManageMenu } from "./manage/ManageBar";
import { NAV_ITEMS } from "./nav";
import { Logo } from "./Logo";

export async function SiteHeader() {
  const user = await getSessionUser().catch(() => null);
  const manages = (await canManage()) && !(await getViewMode());
  return (
    <header data-site-chrome className="sticky top-0 z-30 border-b border-slate-200 bg-white/85 backdrop-blur dark:border-slate-800 dark:bg-slate-950/85">
      <div className="site-width mx-auto flex h-16 items-center gap-3 px-4 lg:gap-6">
        <Logo user={manages ? "manager" : user ? "member" : null} />
        <nav className="hidden flex-1 items-center gap-0.5 md:flex" aria-label="ניווט ראשי">
          {NAV_ITEMS.map((item) => (
            <Link key={item.href} href={item.href} className={buttonClass("ghost", "px-3 whitespace-nowrap md:max-lg:px-1.5!")}>
              {/* Between the phone's tab bar and lg there is no room for the long names. */}
              <span className="lg:hidden">{item.short}</span>
              <span className="max-lg:hidden">{item.label}</span>
            </Link>
          ))}
          <Link href="/law" className={buttonClass("ghost", "px-3 whitespace-nowrap max-lg:hidden")}>
            חוק ותקנות
          </Link>
          <Link href="/facility" className={buttonClass("ghost", "px-3 whitespace-nowrap max-xl:hidden")}>
            המתקן
          </Link>
          <Link href="/products" className={buttonClass("ghost", "px-3 whitespace-nowrap max-xl:hidden")}>
            מוצרים
          </Link>
        </nav>
        <div className="ms-auto flex items-center gap-2 max-sm:gap-1">
          {user ? (
            <>
              <Bell />
              <Link href="/dashboard" aria-label="האזור שלי" title="האזור שלי" className={headerIconClass}>
                <House className="size-5" aria-hidden />
              </Link>
              {manages && <ManageMenu attention={await countAttention()} />}
              <form action={signOutAction}>
                <button aria-label="יציאה מהחשבון" title="יציאה מהחשבון" className={headerIconClass}>
                  <LogOut className="size-5 -scale-x-100" aria-hidden />
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/pricing" className={buttonClass("ghost", "max-sm:hidden!")}>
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
