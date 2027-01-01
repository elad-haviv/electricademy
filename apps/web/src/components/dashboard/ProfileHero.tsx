import Image from "next/image";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { Pencil, UserRound } from "lucide-react";
import { Badge, buttonClass, cn } from "@electricademy/ui";
import { Avatar } from "@/components/community/Avatar";
import { profileHref } from "@/lib/community/profile";

const joined = new Intl.DateTimeFormat("he-IL", { month: "long", year: "numeric", timeZone: "Asia/Jerusalem" });

export interface Me {
  id: string;
  /** The name that others see, or the name of the account until one is chosen. */
  name: string | null;
  /** One letter of it stands for a picture when there is no name either: an account that was opened by email. */
  email: string | null;
  /** Chose a name, and so has a public profile. */
  named: boolean;
  manager: boolean;
  picture: string | null;
  bio: string | null;
  joinedAt: Date;
}

/** The learner's own block at the top of the personal area, in the look of their public profile (app/u/[id]). */
export function ProfileHero({ me, editable, pro, facts, children }: { me: Me; /** Not in "visitor view". */ editable: boolean; pro: boolean; facts: string[]; children: ReactNode }) {
  const light = !me.picture && "bg-spark-400! text-[#0d1a4a]!";
  return (
    <header className="on-dark relative z-10 rounded-2xl bg-[#0d1a4a] p-5 text-white lg:rounded-2xl lg:px-10 lg:py-9">
      <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden rounded-[inherit]">
        <Image src="/images/world/journey-hero.webp" alt="" fill sizes="(min-width: 1280px) 1280px, 100vw" className="object-cover object-left opacity-80" />
        <div className="absolute inset-0 bg-gradient-to-l from-[#0d1a4a] via-[#0d1a4a]/90 to-[#0d1a4a]/30" />
        <span className="live-line absolute inset-x-0 bottom-0" />
      </div>
      <div className="grid items-center gap-5 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:gap-8">
        <div className="contents max-lg:flex max-lg:items-center max-lg:gap-4">
          <span className="shrink-0 rounded-full p-1 ring-3 ring-spark-400">
            <Avatar person={{ ...me, name: me.name ?? me.email ?? "" }} className={cn("size-18! text-2xl! lg:size-32! lg:text-4xl! [&_svg]:size-9 lg:[&_svg]:size-14", light)} />
          </span>
          <div className="min-w-0">
            <h1 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xl font-extrabold tracking-tight wrap-anywhere lg:text-4xl">
              {me.name ? (
                <>
                  <span className="sr-only">האזור שלי: </span>
                  <bdi>{me.name}</bdi>
                </>
              ) : (
                "האזור שלי"
              )}
              {pro && <Badge tone="pro">Pro</Badge>}
            </h1>
            <p className="mt-1 text-sm text-brand-100 lg:text-base">
              {[`באתר מאז ${joined.format(me.joinedAt)}`, ...facts].map((f, i) => (
                <Fragment key={f}>
                  {i > 0 && <span className="max-sm:hidden"> · </span>}
                  <span className="whitespace-nowrap max-sm:block">{f}</span>
                </Fragment>
              ))}
            </p>
            <div className="max-lg:hidden">
              <About me={me} editable={editable} />
            </div>
          </div>
        </div>
        <div className="lg:hidden">
          <About me={me} editable={editable} />
        </div>
        {children}
      </div>
    </header>
  );
}

function About({ me, editable }: { me: Me; editable: boolean }) {
  return (
    <>
      {me.bio ? (
        <p className="line-clamp-3 max-w-2xl leading-7 wrap-anywhere lg:mt-3" dir="auto">
          {me.bio}
        </p>
      ) : (
        editable && <p className="max-w-2xl leading-7 text-brand-100 lg:mt-3">{me.named ? "ספרו במשפט מי אתם ומה אתם לומדים." : "עוד לא בחרתם שם לתצוגה. בפרופיל בוחרים שם, תמונה וכמה מילים, וכך יכירו אתכם בקהילה."}</p>
      )}
      {editable && (
        <p className="mt-3 flex flex-wrap gap-2 lg:mt-4">
          <Link href="/dashboard/profile" className={buttonClass(me.named ? "ghost" : "spark", cn("min-h-11", me.named && "bg-white/10! text-white! ring-1 ring-white/25 hover:bg-white/20!"))}>
            <Pencil className="size-4" aria-hidden />
            {me.named ? "עריכת הפרופיל" : "יצירת הפרופיל שלי"}
          </Link>
          {me.named && (
            <Link href={profileHref(me.id)} className={buttonClass("ghost", "min-h-11 bg-white/10! text-white! ring-1 ring-white/25 hover:bg-white/20!")}>
              <UserRound className="size-4" aria-hidden />
              הפרופיל הציבורי
            </Link>
          )}
        </p>
      )}
    </>
  );
}
