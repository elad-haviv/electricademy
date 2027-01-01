import Image from "next/image";
import type { ReactNode } from "react";
import { cn } from "@electricademy/ui";

/**
 * The head of a page with no banner of its own that the owner can change: navy from edge to edge, with the line under
 * it. `scene`: a still of the 3D world from public/images/world. PageBanner is the head with the owner's picture.
 */
export function PageHead({ title, subtitle, crumbs, action, scene, className, children }: { title: ReactNode; subtitle?: ReactNode; crumbs?: ReactNode; action?: ReactNode; scene?: string; className?: string; /** Under the text, such as a search. */ children?: ReactNode }) {
  return (
    <header className={cn("bleed night on-dark relative isolate -mt-6 overflow-hidden bg-[#0d1a4a] text-white", className)}>
      {scene && (
        <div aria-hidden className="absolute inset-y-0 end-0 -z-10 w-full opacity-35 md:w-[62%] md:opacity-100">
          <Image src={`/images/world/${scene}.webp`} alt="" fill sizes="(min-width: 768px) 62vw, 100vw" className="object-cover" />
          <div className="absolute inset-0 bg-linear-to-l from-[#0d1a4a] via-[#0d1a4a]/25 via-60% to-transparent" />
        </div>
      )}
      <div className={cn("site-width mx-auto flex flex-col justify-center gap-3 px-4 py-8", scene && "md:min-h-64")}>
        {crumbs && <nav aria-label="פירורי לחם" className="text-sm text-brand-200 [&_a]:inline-flex [&_a]:min-h-8 [&_a]:items-center [&_a]:underline [&_a]:underline-offset-4">{crumbs}</nav>}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className={cn("space-y-3", scene ? "md:max-w-[34rem]" : "max-w-4xl")}>
            <h1 className="text-4xl leading-[1.08] font-black tracking-tight text-balance lg:text-5xl">{title}</h1>
            {subtitle && <div className="text-lg leading-relaxed text-brand-100">{subtitle}</div>}
            {children}
          </div>
          {action}
        </div>
      </div>
      <div aria-hidden className="live-line rounded-none!" />
    </header>
  );
}
