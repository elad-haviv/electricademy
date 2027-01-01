import Image from "next/image";
import type { ReactNode } from "react";
import { cn } from "@electricademy/ui";
import { ImageTools, type ImageOf } from "@/components/manage/ImageTools";
import { Stage } from "@/components/world/Stage";

/** Page header: a picture that melts into deep navy, with the text at the start (right in RTL). */
export function PageBanner({
  title,
  subtitle,
  image,
  imageOf,
  eyebrow,
  stage,
  tall = false,
  crumbs,
  strip,
  children,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  /** "" when the owner took the picture off. */
  image: string;
  /** What the picture belongs to, for the manager's buttons that change it. */
  imageOf: ImageOf;
  eyebrow?: ReactNode;
  /** A camera stop of the 3D world in place of the picture, across the whole stage. Only while the picture is the site's own: see siteStage. */
  stage?: string;
  /** For the page of one thing, such as a track, and not of a list. */
  tall?: boolean;
  /** The way back, above the title. */
  crumbs?: ReactNode;
  /** Facts along the bottom edge. */
  strip?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="bleed night on-dark relative isolate -mt-6 mb-8 overflow-hidden bg-[#0d1a4a] text-white">
      {stage ? (
        <div className="relative h-52 md:absolute md:inset-0 md:-z-10 md:h-auto">
          <Stage key={stage} stop={stage} priority shift={0.17} className="size-full" />
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-linear-to-t from-[#0d1a4a] via-transparent via-40% to-transparent md:bg-linear-to-l md:via-[#0d1a4a]/70 md:via-45% md:to-75%" />
        </div>
      ) : (
        image && (
          <div className="relative aspect-[16/10] max-h-72 w-full md:absolute md:inset-y-0 md:end-0 md:-z-10 md:aspect-auto md:max-h-none md:w-[58%]">
            <Image src={image} alt="" fill sizes="(min-width: 768px) 58vw, 100vw" className="object-cover" priority />
            <div aria-hidden className="absolute inset-0 bg-linear-to-t from-[#0d1a4a] via-transparent via-45% to-transparent md:bg-linear-to-l md:via-[#0d1a4a]/15" />
          </div>
        )
      )}
      <div
        className={cn(
          "site-width relative mx-auto flex flex-col justify-center px-4 pb-8 md:py-10",
          (stage || image) && "-mt-10 md:mt-0",
          !(stage || image) && "pt-8",
          tall ? "md:min-h-[28rem]" : "md:min-h-72",
          stage && "md:pointer-events-none md:[&_:is(a,button,input,form,[data-inline-text],[contenteditable])]:pointer-events-auto",
        )}
      >
        <div className="flex flex-col gap-3 md:max-w-[50%] lg:max-w-[34rem]">
          {crumbs}
          {eyebrow}
          <h1 className={cn("leading-[1.08] font-black tracking-tight text-balance", tall ? "text-4xl md:text-5xl lg:text-6xl" : "text-4xl lg:text-5xl")}>{title}</h1>
          {subtitle && <div className="text-lg leading-relaxed text-brand-100">{subtitle}</div>}
          {children}
        </div>
        <ImageTools {...imageOf} shown={Boolean(image)} className="absolute end-4 top-4 z-20" />
      </div>
      {strip && <div className="border-t border-white/15 bg-[#081031]/70">{strip}</div>}
      <div aria-hidden className="live-line rounded-none!" />
    </header>
  );
}
