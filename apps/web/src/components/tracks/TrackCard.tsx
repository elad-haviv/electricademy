import Image from "next/image";
import { cn } from "@electricademy/ui";
import { countReadyLessons, type Track } from "@electricademy/content";
import { HiddenBadge } from "@/components/HiddenBadge";
import { CardLink, EditText } from "@/components/manage/EditText";
import { ItemTools } from "@/components/manage/ItemTools";
import { Tags } from "@/components/manage/Tags";
import { TrackLevel } from "@/components/manage/TrackLevel";
import { hasOwnTier } from "@/lib/edits/catalog";
import { lessonCountText } from "@/lib/lessonCount";
import { hasVideos } from "@/lib/videos";
import { seesHidden } from "@/lib/visibility";
import { VideoMark } from "./VideoMark";

/** The grid that track cards stand in. */
export const trackGrid = "grid gap-4 md:grid-cols-2 md:gap-6 lg:grid-cols-3";

/**
 * How the first card of `n` fills its grid, so that the last row has no hole: across two columns or three, with the
 * picture beside the text.
 */
export function firstCard(n: number): string {
  const md = n % 2 === 1;
  const lg = n % 3;
  return cn(
    md && "md:max-lg:col-span-2 md:max-lg:[&_.group]:grid md:max-lg:[&_.group]:grid-cols-[46%_minmax(0,1fr)] md:max-lg:[&_[data-art]]:aspect-auto md:max-lg:[&_[data-text]]:mt-0 md:max-lg:[&_[data-text]]:py-8",
    lg > 0 && "lg:[&_.group]:grid lg:[&_.group]:min-h-80 lg:[&_.group]:grid-cols-[46%_minmax(0,1fr)] lg:[&_[data-art]]:aspect-auto lg:[&_[data-text]]:mt-0 lg:[&_[data-text]]:py-8",
    lg === 1 && "lg:col-span-3",
    lg === 2 && "lg:col-span-2",
  );
}

/** A track, on the home page and on /tracks. Its title is an h3. On a phone the picture stands beside the text. Always dark, like the pictures. */
export async function TrackCard({ track: t, found, category }: { track: Track; /** The unit or the lesson that a search found in it. */ found?: string; /** Said on the card where the list is not divided by it. */ category?: string }) {
  const admin = await seesHidden();
  const ready = countReadyLessons(t, admin);
  return (
    <div className="night relative flex flex-col">
      <CardLink
        href={`/tracks/${t.slug}`}
        label={t.title}
        className="group grid flex-1 grid-cols-[7.5rem_minmax(0,1fr)] overflow-hidden rounded-2xl bg-slate-900 ring-1 ring-slate-800 transition duration-200 hover:ring-2 hover:ring-brand-400 hover:shadow-[0_0_32px_-8px] hover:shadow-brand-500 md:flex md:flex-col"
      >
        <div data-art className="relative overflow-hidden bg-[#0d1a4a] md:aspect-[4/3]">
          {t.image && <Image src={t.image} alt="" fill sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 240px" className="object-cover transition duration-500 group-hover:scale-105" />}
          <div aria-hidden className="absolute inset-0 bg-linear-to-r from-slate-900 to-transparent to-35% md:bg-linear-to-t md:to-45%" />
          {(await hasVideos(t)) && <VideoMark className="absolute end-3 top-3 max-md:hidden" />}
        </div>
        <div data-text className="relative flex flex-1 flex-col p-4 md:-mt-10 md:p-6 md:pt-0">
          <p className="mb-2 flex flex-wrap items-center gap-2 text-sm text-slate-300">
            <Tags kind="track" id={t.slug} title={t.title} tier={t.tier} ownTier={hasOwnTier(t)} />
            <TrackLevel slug={t.slug} title={t.title} />
            <HiddenBadge item={t} />
          </p>
          <h3 className="text-xl font-black transition-colors group-hover:text-spark-300 md:text-2xl">
            <EditText kind="track" id={t.slug} field="title">{t.title}</EditText>
          </h3>
          <p className="mt-1.5 line-clamp-2 leading-relaxed text-slate-300 has-[[data-inline-text]]:line-clamp-none has-[[data-pencil]]:line-clamp-none md:mt-2 md:line-clamp-3">
            <EditText kind="track" id={t.slug} field="description">{t.description}</EditText>
          </p>
          {found && (
            <p className="mt-3 text-sm font-semibold">
              נמצא בתוך המסלול: <span className="text-brand-300">{found}</span>
            </p>
          )}
          <p className="mt-auto flex flex-wrap justify-between gap-x-4 pt-3 text-sm text-slate-400 md:pt-5">
            <span className={ready ? "font-semibold text-brand-300" : ""}>{lessonCountText(t.modules.reduce((n, m) => n + m.lessons.length, 0), ready)}</span>
            {category && <span className="max-md:hidden">{category}</span>}
          </p>
        </div>
      </CardLink>
      <ItemTools kind="track" id={t.slug} title={t.title} onImage className="absolute start-3 top-3 z-10" />
    </div>
  );
}
