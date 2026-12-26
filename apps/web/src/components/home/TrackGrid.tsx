import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { HiddenBadge } from "@/components/HiddenBadge";
import { CardLink, EditText } from "@/components/manage/EditText";
import { TrackLevel } from "@/components/manage/TrackLevel";
import { Tags } from "@/components/manage/Tags";
import { ItemTools } from "@/components/manage/ItemTools";
import { TrackIcon } from "./EngineeringIcons";

export interface TrackCardData {
  slug: string;
  public?: boolean;
  title: string;
  description: string;
  image: string;
  tier: "free" | "pro";
  /** Free or Pro is the track's own to say (hasOwnTier). */
  ownTier: boolean;
  topics: string[];
  moduleCount: number;
  /** "72 שיעורים · 3 מוכנים" */
  lessons: string;
}

/** The home page's few chosen tracks; the rest are on /tracks. */
export function TrackGrid({ tracks, title, intro }: { tracks: TrackCardData[]; title: ReactNode; intro: ReactNode }) {
  return (
    <>
      <div className="mb-8 flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div>
          <span className="mb-3 inline-flex rounded-full border border-sky-200 bg-sky-100/90 px-3 py-1 text-xs font-extrabold text-sky-800 dark:border-sky-900 dark:bg-sky-950 dark:text-sky-300">
            מפת למידה אחת, מהיסודות ועד מתח גבוה
          </span>
          <h2 className="text-3xl font-black tracking-tight sm:text-4xl">{title}</h2>
          <p className="mt-2 max-w-2xl text-slate-600 dark:text-slate-400">
            {intro}
          </p>
        </div>
        <AllTracksLink className="self-start md:self-auto" />
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {tracks.map((t) => (
          <div key={t.slug} className="relative flex flex-col">
          <CardLink
            href={`/tracks/${t.slug}`}
            label={t.title}
            className="group flex flex-1 flex-col overflow-hidden rounded-2xl border-2 border-slate-200/90 bg-white shadow-xs transition-all duration-200 hover:border-slate-900 hover:shadow-xl dark:border-slate-800 dark:bg-slate-900 dark:hover:border-spark-400"
          >
            <div className="relative">
              <div className="relative aspect-[16/10] overflow-hidden bg-[#0d1a4a]">
                {t.image && <Image src={t.image} alt="" fill sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw" className="object-cover transition duration-500 group-hover:scale-105" />}
              </div>
              <span className="absolute start-4 bottom-0 translate-y-1/2 rounded-2xl border border-slate-200 bg-white p-2 shadow-md transition-colors group-hover:border-amber-400">
                <TrackIcon slug={t.slug} />
              </span>
              <div className="on-image absolute end-3 top-3 flex max-w-[70%] flex-wrap justify-end gap-1.5">
                <Tags kind="track" id={t.slug} title={t.title} tier={t.tier} ownTier={t.ownTier} />
              </div>
            </div>
            <div className="flex flex-1 flex-col p-6 pt-9">
              <p className="mb-1 flex flex-wrap items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                <TrackLevel slug={t.slug} title={t.title} />
                <HiddenBadge item={t} />
              </p>
              <h3 className="text-xl font-black transition-colors group-hover:text-amber-700 dark:group-hover:text-spark-300"><EditText kind="track" id={t.slug} field="title">{t.title}</EditText></h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400"><EditText kind="track" id={t.slug} field="description">{t.description}</EditText></p>
              <ul className="mt-4 mb-5 space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                {t.topics.map((topic) => (
                  <li key={topic} className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-amber-500" />
                    {topic}
                  </li>
                ))}
              </ul>
              <div className="mt-auto flex items-center justify-between border-t border-slate-200/80 pt-4 text-xs font-bold dark:border-slate-800">
                <span className="text-slate-500 dark:text-slate-400">
                  {t.moduleCount === 1 ? "מודול אחד" : `${t.moduleCount} מודולים`} ·{" "}
                  <span className="text-sky-700 dark:text-sky-400">{t.lessons}</span>
                </span>
                <span className="flex items-center gap-1 font-extrabold group-hover:text-amber-700 dark:group-hover:text-spark-300">
                  לסילבוס
                  <ChevronLeft className="size-4 transition-transform group-hover:-translate-x-1" aria-hidden />
                </span>
              </div>
            </div>
          </CardLink>
          <ItemTools kind="track" id={t.slug} title={t.title} onImage className="absolute start-3 top-3 z-10" />
          </div>
        ))}
      </div>
    </>
  );
}

function AllTracksLink({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/tracks"
      className={`inline-flex shrink-0 items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-extrabold text-white transition-colors hover:bg-slate-700 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200 ${className}`}
    >
      לכל מסלולי הלימוד
      <ChevronLeft className="size-4" aria-hidden />
    </Link>
  );
}
