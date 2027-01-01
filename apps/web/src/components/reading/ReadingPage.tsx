import Image from "next/image";
import type { ReactNode } from "react";
import { cn } from "@electricademy/ui";
import { ImageTools, type ImageOf } from "@/components/manage/ImageTools";
import { asideColumn, asideGrid, besideAside } from "./columns";

/**
 * The page of a text to read: an article, a lesson, an interpretation. On phones and tablets it is one plain column.
 * From lg up: a navy head from edge to edge, with the picture when there is one, the text on the light page itself,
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
      <header className="bleed night on-dark reading-header relative isolate -mt-6 overflow-hidden bg-[#0d1a4a] text-white">
        {image && (
          <div className="absolute inset-y-0 end-0 -z-10 w-[48%] max-lg:hidden">
            <Image src={image} alt="" fill sizes="(min-width: 1024px) 48vw, 1px" className="object-cover" />
            <div aria-hidden className="absolute inset-0 bg-linear-to-l from-[#0d1a4a] via-transparent via-45% to-transparent" />
          </div>
        )}
        <div className={cn("site-width relative mx-auto flex flex-col justify-center px-4 py-8 lg:py-12", image && "lg:min-h-96")}>
          <div className={cn(image ? "lg:max-w-[50%]" : "max-w-4xl")}>
            <div className="text-brand-200 [&_a]:text-brand-200!">{back}</div>
            {meta && <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-brand-100">{meta}</div>}
            <h1 className="mt-3 text-4xl leading-[1.12] font-black tracking-tight text-balance lg:text-5xl">{title}</h1>
            {summary && <div className="mt-4 text-lg leading-relaxed text-brand-100">{summary}</div>}
          </div>
          {imageOf && <ImageTools {...imageOf} shown={Boolean(image)} className="absolute end-4 top-4 z-20 hidden lg:flex" />}
        </div>
        <div aria-hidden className="live-line rounded-none!" />
      </header>

      <div className={cn("mt-8 lg:mt-12", Boolean(aside) && asideGrid)}>
        {/* Before the text in the document, so the keyboard and a screen reader meet the contents first. */}
        {aside && (
          <div
            data-reading-aside
            className={asideColumn}
          >
            {aside}
          </div>
        )}
        <div className={cn(besideAside, "reading-sheet relative")}>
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
