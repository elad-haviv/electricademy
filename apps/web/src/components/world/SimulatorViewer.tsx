"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { buttonClass } from "@electricademy/ui";
import { HiddenBadge } from "@/components/HiddenBadge";
import { Stage } from "./Stage";

interface Item {
  slug: string;
  name: string;
  /** A camera stop: the equipment that the simulator is about. */
  stop: string;
  text: string;
  public: boolean;
  shot: { src: string; caption: string };
}

/** The equipment behind the simulators, to turn around before going in. Every simulator is in the cards below it too. */
export function SimulatorViewer({ items }: { items: Item[] }) {
  const [slug, setSlug] = useState(items[0]?.slug);
  const item = items.find((i) => i.slug === slug) ?? items[0];
  if (!item) return null;
  return (
    <section aria-labelledby="viewer-heading" className="mb-10">
      <h2 id="viewer-heading" className="mb-4 text-2xl font-black sm:text-3xl">
        מסובבים את הציוד, ואז מפעילים אותו
      </h2>
      <div className="grid gap-5 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <ul className="order-2 grid content-start gap-2.5 sm:grid-cols-2 lg:order-none lg:grid-cols-1">
          {items.map((i) => (
            <li key={i.slug}>
              <button
                type="button"
                aria-pressed={i.slug === item.slug}
                onClick={() => setSlug(i.slug)}
                className="grid w-full grid-cols-[7rem_minmax(0,1fr)] items-center gap-3.5 rounded-2xl bg-white p-2 text-start leading-snug font-semibold ring-1 ring-slate-200 hover:ring-brand-600 aria-pressed:bg-brand-50 aria-pressed:ring-2 aria-pressed:ring-brand-600 dark:bg-slate-900 dark:ring-slate-800 dark:hover:ring-brand-400 dark:aria-pressed:bg-brand-950 dark:aria-pressed:ring-brand-400"
              >
                <Image src={`/images/world/${i.stop}.webp`} alt="" width={1200} height={760} sizes="112px" className="aspect-[1.6] rounded-xl object-cover" />
                <span>
                  {i.name}
                  <HiddenBadge item={i} />
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="on-dark overflow-hidden rounded-2xl bg-[#0d1a4a] text-white dark:ring-1 dark:ring-slate-800">
          <Stage key={item.stop} stop={item.stop} name={item.name} className="h-64 sm:h-96" />
          <div className="grid items-center gap-5 p-5 sm:grid-cols-[minmax(0,1fr)_15rem] sm:p-6" aria-live="polite">
            <div>
              <h3 className="text-2xl font-extrabold">{item.name}</h3>
              <p className="mt-1 text-brand-100">{item.text}</p>
              <Link href={`/simulators/${item.slug}`} className={buttonClass("spark", "mt-4 min-h-12 px-6")}>
                לסימולטור
                <ChevronLeft className="size-5" aria-hidden />
              </Link>
            </div>
            <Image src={item.shot.src} alt={item.shot.caption} width={1200} height={750} sizes="(min-width: 640px) 240px, 100vw" className="aspect-[16/10] w-full rounded-xl object-cover object-top ring-1 ring-white/20" />
          </div>
        </div>
      </div>
    </section>
  );
}
