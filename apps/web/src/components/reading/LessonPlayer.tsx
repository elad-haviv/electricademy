import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight, ListTree } from "lucide-react";
import { cn } from "@electricademy/ui";
import { OutlinePanel, ReadLine } from "./LessonBar";

interface Way {
  href: string;
  title: string;
}

const OUTLINE = "lesson-outline";

/** An arrow to the lesson before or after. Hebrew goes to the left, and so does "next". */
function Arrow({ to, name, children }: { to: Way | null; name: string; children: ReactNode }) {
  const look = "inline-flex min-h-11 items-center gap-1 rounded-lg px-3 text-sm font-semibold";
  if (!to) return <span aria-hidden className="w-24" />;
  return (
    <Link href={to.href} aria-label={`${name}: ${to.title}`} title={to.title} className={cn(look, "hover:bg-slate-800")}>
      {children}
    </Link>
  );
}

/**
 * The page of a lesson, laid out as a course player: a slim bar that stays in sight, the whole track beside the text
 * (to its right; behind a button below lg), and the text on a light page from edge to edge. The head and the end are
 * navy, like the rest of the site. Typography: .reading-sheet and .lesson-page in globals.css.
 */
export function LessonPlayer({
  back,
  place,
  previous,
  next,
  outline,
  meta,
  title,
  image,
  summary,
  tools,
  children,
  after,
  end,
}: {
  back: Way;
  /** "שיעור 2 מתוך 30" */
  place: string | null;
  previous: Way | null;
  next: Way | null;
  outline: ReactNode;
  meta?: ReactNode;
  title: ReactNode;
  /** The picture of the track. */
  image?: string;
  summary?: ReactNode;
  tools?: ReactNode;
  children: ReactNode;
  /** The navy end: what to do now. */
  end?: ReactNode;
  /** Under the end, such as the questions. */
  after?: ReactNode;
}) {
  const arrows = (
    <>
      <Arrow to={previous} name="לשיעור הקודם">
        <ChevronRight className="size-5" aria-hidden /> הקודם
      </Arrow>
      <Arrow to={next} name="לשיעור הבא">
        הבא <ChevronLeft className="size-5" aria-hidden />
      </Arrow>
    </>
  );
  const middle = "mx-auto w-full max-w-[60rem] min-[100rem]:max-w-[68rem]";
  return (
    <div data-player className="bleed lesson-page -mt-6 -mb-10 md:-mb-16">
      <div data-lesson-bar className="night sticky top-0 z-30 border-b border-slate-800 bg-slate-950">
        <div className="flex h-14 items-center gap-3 px-4 lg:px-6">
          <Link href={back.href} className="flex min-h-11 min-w-0 items-center gap-1.5 font-bold hover:text-spark-300">
            <ChevronRight className="size-5 shrink-0" aria-hidden />
            <span className="truncate">{back.title}</span>
          </Link>
          <p className="ms-auto shrink-0 text-sm text-slate-300 tabular-nums">{place}</p>
          <nav aria-label="מעבר בין שיעורים" className="flex max-lg:hidden">
            {arrows}
          </nav>
        </div>
        <ReadLine />
      </div>
      <div className="lg:grid lg:grid-cols-[19rem_minmax(0,1fr)] min-[90rem]:grid-cols-[21rem_minmax(0,1fr)]">
        <OutlinePanel id={OUTLINE}>{outline}</OutlinePanel>
        <article className="min-w-0 lg:col-start-2 lg:row-start-1">
          <header className="night relative isolate overflow-hidden bg-[#0d1a4a] px-4 py-8 lg:px-10 lg:py-14">
            {image && (
              <div aria-hidden className="absolute inset-y-0 end-0 -z-10 w-[46%] max-md:hidden">
                <Image src={image} alt="" fill sizes="(min-width: 768px) 40vw, 1px" className="object-cover" />
                <div className="absolute inset-0 bg-linear-to-l from-[#0d1a4a] via-[#0d1a4a]/20 via-60% to-transparent" />
              </div>
            )}
            <div className={cn(middle, "relative")}>
              <div className={cn("mx-auto max-w-[46rem] min-[100rem]:max-w-[54rem]", image && "md:[&>*]:max-w-[62%]")}>
                {meta}
                <h1 className="text-4xl leading-[1.1] font-black tracking-tight text-balance lg:text-5xl">{title}</h1>
                {summary && <div className="mt-3 text-lg leading-relaxed text-brand-100">{summary}</div>}
              </div>
              {tools}
            </div>
            <div aria-hidden className="live-line absolute inset-x-0 bottom-0 rounded-none!" />
          </header>
          <div className="bg-[#f7fafe] px-4 py-8 lg:px-10 lg:py-14 dark:bg-slate-950">
            <div data-lesson-text className={cn(middle, "reading-sheet")}>
              {children}
            </div>
          </div>
          {end && (
            <div className="night bg-[#0d1a4a] px-4 py-8 lg:px-10 lg:py-10">
              <div className="mx-auto max-w-[46rem] min-[100rem]:max-w-[54rem]">{end}</div>
            </div>
          )}
          {after && (
            <div className="px-4 py-8 not-has-[section]:hidden lg:px-10">
              <div className="mx-auto max-w-[46rem] min-[100rem]:max-w-[54rem]">{after}</div>
            </div>
          )}
        </article>
      </div>
      <nav data-lesson-nav aria-label="ניווט בשיעור" className="night fixed inset-x-0 bottom-0 z-30 flex items-center justify-between border-t border-slate-800 bg-slate-950 px-2 pb-[env(safe-area-inset-bottom)] lg:hidden">
        <Arrow to={previous} name="לשיעור הקודם">
          <ChevronRight className="size-5" aria-hidden /> הקודם
        </Arrow>
        <button type="button" popoverTarget={OUTLINE} className="inline-flex min-h-14 items-center gap-2 px-3 text-sm font-bold">
          <ListTree className="size-5" aria-hidden /> תוכן המסלול
        </button>
        <Arrow to={next} name="לשיעור הבא">
          הבא <ChevronLeft className="size-5" aria-hidden />
        </Arrow>
      </nav>
    </div>
  );
}
