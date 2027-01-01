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
  children,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  /** "" when the owner took the picture off. */
  image: string;
  /** What the picture belongs to, for the manager's buttons that change it. */
  imageOf: ImageOf;
  eyebrow?: ReactNode;
  /** A camera stop of the 3D world in place of the picture, across the whole banner. Only while the picture is the site's own: see siteStage. */
  stage?: string;
  children?: ReactNode;
}) {
  return (
    <header
      className={cn(
        "on-dark relative isolate mb-8 grid overflow-hidden rounded-2xl bg-[#0d1a4a] text-white dark:ring-1 dark:ring-slate-800",
        stage ? "md:min-h-88" : image && "md:min-h-80 md:grid-cols-[1.1fr_1fr]",
      )}
    >
      <div className={cn("relative z-10 flex flex-col justify-center gap-3 p-6 sm:p-10", stage && "md:pointer-events-none md:max-w-[36rem] md:justify-end md:[&>*]:pointer-events-auto")}>
        {eyebrow}
        <h1 className="text-4xl leading-tight font-black tracking-tight text-balance lg:text-5xl">{title}</h1>
        {subtitle && <p className="max-w-xl text-lg text-brand-100">{subtitle}</p>}
        {children}
      </div>
      <ImageTools {...imageOf} shown={Boolean(image)} className="absolute end-3 top-3 z-20" />
      {stage ? (
        <div className="relative order-first h-56 md:absolute md:inset-0 md:-z-10 md:h-auto">
          <Stage key={stage} stop={stage} priority shift={0.17} className="size-full" />
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0d1a4a] via-transparent via-30% to-transparent md:bg-gradient-to-l md:from-[#0d1a4a] md:via-[#0d1a4a]/60 md:via-40% md:to-transparent md:to-65%" />
        </div>
      ) : (
        image && (
          <div className="relative order-first aspect-[16/9] md:order-none md:aspect-auto">
            <Image src={image} alt="" fill sizes="(min-width: 768px) 45vw, 100vw" className="object-cover" priority />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#0d1a4a] via-transparent to-transparent md:bg-gradient-to-l md:from-[#0d1a4a] md:via-[#0d1a4a]/10" />
          </div>
        )
      )}
    </header>
  );
}
