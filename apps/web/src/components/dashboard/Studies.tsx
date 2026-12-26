import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { CheckCircle2, ChevronLeft } from "lucide-react";
import { Badge, buttonClass, cn } from "@electricademy/ui";
import { sheet } from "@/components/community/styles";
import { When } from "@/components/community/When";
import { HiddenBadge } from "@/components/HiddenBadge";
import type { Study, Suggestion } from "@/lib/studyStore";

const list = cn(sheet, "divide-y divide-slate-200 overflow-hidden dark:divide-slate-800");
const row = "relative flex items-center gap-4 p-4 hover:bg-slate-50 has-[a:focus-visible]:bg-slate-50 lg:gap-5 lg:px-5 dark:hover:bg-slate-800/50 dark:has-[a:focus-visible]:bg-slate-800/50";
const quiet = "text-sm text-slate-600 dark:text-slate-400";

const countText = ({ done, total, unit }: Study) =>
  done === 0 ? "התחלתם" : unit === "chapters" ? `${done === 1 ? "פרק אחד" : `${done} פרקים`} מתוך ${total}` : total === 1 ? "השיעור היחיד שמוכן" : `${done === 1 ? "שיעור אחד" : `${done} שיעורים`} מתוך ${total}${"\u00a0"}שמוכנים`;

/** Where the learner stands, when there is nothing to open. */
function standing(s: Study): string {
  if (s.finished) return "סיימתם את הכול";
  if (s.locked) return "ההתקדמות שמורה. ההמשך פתוח למנויי Pro.";
  return "סיימתם את כל מה שמוכן. שיעורים נוספים בהכנה.";
}

/** The router does not know the course apps, so they get a plain link. */
function StudyLink({ to, className, children }: { to: { href: string; app?: boolean }; className: string; children: ReactNode }) {
  return to.app ? (
    <a href={to.href} className={className}>
      {children}
    </a>
  ) : (
    <Link href={to.href} className={className}>
      {children}
    </Link>
  );
}

function Bar({ study, className }: { study: Study; className?: string }) {
  return (
    <div
      className={cn("h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700", className)}
      role="progressbar"
      aria-valuenow={study.percent}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`התקדמות: ${study.title}`}
    >
      <div className="h-full min-w-2 rounded-full bg-brand-600 dark:bg-brand-400" style={{ width: `${study.percent}%` }} />
    </div>
  );
}

function Picture({ src, className, sizes }: { src: string; className: string; sizes: string }) {
  return <div className={cn("relative shrink-0 overflow-hidden bg-[#0d1a4a]", className)}>{src && <Image src={src} alt="" fill sizes={sizes} className="object-cover" />}</div>;
}

/** The one thing to go on with: what the learner did last. */
export function ContinueCard({ study }: { study: Study & { next: NonNullable<Study["next"]> } }) {
  return (
    <div className={cn(sheet, "grid overflow-hidden md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]")}>
      <Picture src={study.image} sizes="(min-width: 768px) 32rem, 100vw" className="aspect-[2/1] md:aspect-auto md:min-h-72" />
      <div className="flex flex-col justify-center p-5 lg:p-9">
        <p className={cn(quiet, "flex flex-wrap items-center gap-2 font-semibold")}>
          <span>
            <Link href={study.href} className="underline-offset-4 hover:underline">
              {study.title}
            </Link>
            {study.next.module && ` · ${study.next.module}`}
          </span>
          <HiddenBadge item={study} />
        </p>
        <h3 className="mt-1 text-2xl leading-tight font-extrabold tracking-tight lg:text-3xl">{study.next.title}</h3>
        <Bar study={study} className="mt-5" />
        <p className={cn(quiet, "mt-2 flex flex-wrap justify-between gap-x-4")}>
          <span>{countText(study)}</span>
          <span>
            למדתם <When date={study.lastAt} />
          </span>
        </p>
        <StudyLink to={study.next} className={buttonClass("spark", "mt-6 min-h-12 px-7 text-base max-sm:w-full sm:self-start")}>
          {study.unit === "lessons" ? "לשיעור הבא" : "להמשיך ללמוד"}
          <ChevronLeft className="size-5" aria-hidden />
        </StudyLink>
      </div>
    </div>
  );
}

export function StudyRows({ studies }: { studies: Study[] }) {
  return (
    <ul className={list}>
      {studies.map((s) => (
        <li key={`${s.unit}-${s.slug}`} className={row}>
          <Picture src={s.image} sizes="8rem" className="aspect-[4/3] w-20 rounded-xl lg:w-28" />
          <div className="min-w-0 flex-1">
            <h3 className="flex flex-wrap items-center gap-2 font-bold lg:text-lg">
              <StudyLink to={s.next ?? s} className="after:absolute after:inset-0">
                {s.title}
              </StudyLink>
              <HiddenBadge item={s} />
            </h3>
            {s.next ? (
              <p className={cn(quiet, "line-clamp-1")}>{s.finished ? "הרחבה, רשות:" : "הבא:"} {s.next.title}</p>
            ) : (
              <p className={cn("flex items-center gap-1 text-sm font-semibold", s.locked ? "text-slate-700 dark:text-slate-300" : "text-emerald-800 dark:text-emerald-300")}>
                {!s.locked && <CheckCircle2 className="size-4 shrink-0" aria-hidden />}
                {standing(s)}
              </p>
            )}
            {(s.next || s.locked) && (
              <div className="mt-2 flex items-center gap-3">
                <Bar study={s} className="flex-1" />
                <span className={cn(quiet, "whitespace-nowrap")}>
                  {s.done > 0 ? `${s.done} מתוך ${s.total}` : "התחלתם"}
                </span>
              </div>
            )}
          </div>
          <ChevronLeft className="size-5 shrink-0 text-slate-400" aria-hidden />
        </li>
      ))}
    </ul>
  );
}

/** Tracks to begin with: no bars and no zeros. */
export function Suggestions({ items }: { items: Suggestion[] }) {
  return (
    <ul className={cn("grid gap-4 lg:gap-6", items.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3")}>
      {items.map(({ track, ready, locked }) => (
        <li key={track.slug} className={cn(sheet, "relative flex overflow-hidden transition-shadow hover:shadow-lg has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-brand-600 md:flex-col")}>
          <Picture src={track.image} sizes="(min-width: 768px) 26rem, 7rem" className="w-28 md:aspect-[16/9] md:w-full" />
          <div className="flex min-w-0 flex-1 flex-col p-4 lg:p-5">
            <h3 className="text-lg leading-6 font-extrabold">
              <Link href={`/tracks/${track.slug}`} className="outline-none after:absolute after:inset-0">
                {track.title}
              </Link>
            </h3>
            <p className={cn(quiet, "mt-1 line-clamp-2")}>{track.description}</p>
            <p className="mt-auto flex items-center gap-2 pt-3 text-sm font-semibold text-slate-700 dark:text-slate-300">
              {ready === 1 ? "שיעור אחד מוכן" : `${ready} שיעורים מוכנים`}
              {locked && <Badge tone="pro">Pro</Badge>}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
