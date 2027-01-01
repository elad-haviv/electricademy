import { cn } from "@electricademy/ui";
import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import type { Track } from "@electricademy/content";
import { firstCard, TrackCard, trackGrid } from "@/components/tracks/TrackCard";

/** The home page's few chosen tracks; the rest are on /tracks. */
export function TrackGrid({ tracks, title, intro }: { tracks: Track[]; title: ReactNode; intro: ReactNode }) {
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

      <div className={trackGrid}>
        {tracks.map((t, i) => (
          <div key={t.slug} className={cn("grid", i === 0 && tracks.length > 2 && firstCard(tracks.length))}>
            <TrackCard track={t} />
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
