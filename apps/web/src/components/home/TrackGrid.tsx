import { buttonClass } from "@electricademy/ui";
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
          <span className="mb-3 inline-flex rounded-md bg-brand-100 px-3 py-1 text-xs font-extrabold text-brand-800 dark:bg-slate-800 dark:text-brand-200">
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
      className={buttonClass("secondary", `min-h-11 shrink-0 ${className}`)}
    >
      לכל מסלולי הלימוד
      <ChevronLeft className="size-4" aria-hidden />
    </Link>
  );
}
