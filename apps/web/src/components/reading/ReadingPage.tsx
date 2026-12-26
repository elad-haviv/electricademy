import Image from "next/image";
import type { ReactNode } from "react";
import { cn } from "@electricademy/ui";
import { ImageTools, type ImageOf } from "@/components/manage/ImageTools";

/**
 * The page of a text to read: an article, a lesson, an interpretation. On phones and tablets it is one plain column.
 * From lg up it fills the site's width: a navy header, with the picture when there is one, the text on a white sheet,
 * and beside it (left, where a Hebrew line ends) a column that stays in sight. Typography: .reading-sheet in globals.css.
 */
export function ReadingPage({
  back,
  meta,
  title,
  summary,
  image,
  imageOf,
  aside,
  children,
}: {
  back: ReactNode;
  meta?: ReactNode;
  title: ReactNode;
  summary?: ReactNode;
  image?: string;
  /** What the picture belongs to, for the manager's buttons that change it. */
  imageOf?: ImageOf;
  /** Shown from lg up only, so nothing that the reader must see belongs here alone. */
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <article>
      {back}
      <header
        className={cn(
          "reading-header relative mt-4 lg:grid lg:overflow-hidden lg:rounded-3xl lg:bg-[#0d1a4a] lg:text-white",
          image && "lg:min-h-80 lg:grid-cols-[minmax(0,1fr)_26rem] min-[90rem]:grid-cols-[minmax(0,1fr)_30rem]",
        )}
      >
        <div className="lg:flex lg:flex-col lg:justify-center lg:p-10 min-[90rem]:p-12">
          {meta && <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500 lg:text-brand-100 dark:text-slate-400 dark:lg:text-brand-100">{meta}</div>}
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight lg:mt-3 lg:text-balance lg:text-4xl lg:leading-tight min-[90rem]:text-[2.625rem]">{title}</h1>
          {summary && <div className="mt-2 text-lg text-slate-600 lg:mt-4 lg:max-w-2xl lg:text-brand-100 dark:text-slate-400 dark:lg:text-brand-100">{summary}</div>}
        </div>
        {imageOf && <ImageTools {...imageOf} shown={Boolean(image)} className="absolute end-3 top-3 z-20 hidden lg:flex" />}
        {image && (
          <div className="relative hidden lg:block">
            <Image src={image} alt="" fill sizes="(min-width: 1440px) 480px, (min-width: 1024px) 416px, 1px" className="object-cover" />
            <div aria-hidden className="absolute inset-y-0 start-0 w-24 bg-linear-to-l from-[#0d1a4a] to-transparent" />
          </div>
        )}
      </header>

      <div className={cn("mt-8", Boolean(aside) && "lg:grid lg:grid-cols-[minmax(0,1fr)_15rem] lg:gap-8 xl:grid-cols-[minmax(0,1fr)_17rem] min-[90rem]:grid-cols-[minmax(0,1fr)_19rem] min-[90rem]:gap-12")}>
        {/* Before the text in the document, so the keyboard and a screen reader meet the contents first. */}
        {aside && (
          <div
            data-reading-aside
            className="hidden space-y-8 lg:sticky lg:top-24 lg:col-start-2 lg:row-start-1 lg:block lg:max-h-[calc(100dvh-8rem)] lg:self-start lg:overflow-y-auto lg:p-1"
          >
            {aside}
          </div>
        )}
        <div className="reading-sheet relative min-w-0 lg:col-start-1 lg:row-start-1 lg:rounded-3xl lg:bg-white lg:p-10 lg:ring-1 lg:ring-slate-200 min-[90rem]:p-12 dark:lg:bg-slate-900 dark:lg:ring-slate-800">
          {children}
        </div>
      </div>
    </article>
  );
}

/** A titled list of links in the side column. */
export function AsideLinks({ title, children, list }: { title: string; children?: ReactNode; /** In place of `children`: a whole list of its own. */ list?: ReactNode }) {
  return (
    <nav aria-label={title}>
      <p className="mb-2 text-sm font-bold">{title}</p>
      {list ?? <ul className={asideListClass}>{children}</ul>}
    </nav>
  );
}
export const asideListClass = "divide-y divide-slate-200 border-t border-slate-200 text-sm leading-5 dark:divide-slate-800 dark:border-slate-800";
export const asideLinkClass = "block py-2.5 text-slate-700 hover:text-brand-700 dark:text-slate-300 dark:hover:text-brand-300";
