import Image from "next/image";
import { ChevronLeft } from "lucide-react";
import { countReadyLessons, FINISH_MODULE, type Track } from "@electricademy/content";
import { HiddenBadge } from "@/components/HiddenBadge";
import { TrackIcon } from "@/components/home/EngineeringIcons";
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
export const trackGrid = "grid gap-6 md:grid-cols-2 lg:grid-cols-3";

/** A track, on the home page and on /tracks. Its title is an h3. */
export async function TrackCard({ track: t, found }: { track: Track; /** The unit or the lesson that a search found in it. */ found?: string }) {
  const admin = await seesHidden();
  const count = t.modules.filter((m) => m.slug !== FINISH_MODULE).length;
  const parts = t.course ? `${count} פרקים` : t.modules.length === 1 ? "מודול אחד" : `${t.modules.length} מודולים`;
  return (
    <div className="relative flex flex-col">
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
          {(await hasVideos(t)) && <VideoMark className="absolute end-3 bottom-3" />}
          <div className="on-image absolute end-3 top-3 flex max-w-[70%] flex-wrap justify-end gap-1.5">
            <Tags kind="track" id={t.slug} title={t.title} tier={t.tier} ownTier={hasOwnTier(t)} />
          </div>
        </div>
        <div className="flex flex-1 flex-col p-6 pt-9">
          <p className="mb-1 flex flex-wrap items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
            <TrackLevel slug={t.slug} title={t.title} />
            <HiddenBadge item={t} />
          </p>
          <h3 className="text-xl font-black transition-colors group-hover:text-amber-700 dark:group-hover:text-spark-300"><EditText kind="track" id={t.slug} field="title">{t.title}</EditText></h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400"><EditText kind="track" id={t.slug} field="description">{t.description}</EditText></p>
          {found && (
            <p className="mt-3 text-sm font-semibold">
              נמצא בתוך המסלול: <span className="text-sky-700 dark:text-sky-400">{found}</span>
            </p>
          )}
          <ul className="mt-4 mb-5 space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            {t.modules.slice(0, 3).map(({ slug, title }) => (
              <li key={slug} className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-amber-500" />
                {title}
              </li>
            ))}
          </ul>
          <div className="mt-auto flex items-center justify-between border-t border-slate-200/80 pt-4 text-xs font-bold dark:border-slate-800">
            <span className="text-slate-500 dark:text-slate-400">
              {parts} ·{" "}
              <span className="text-sky-700 dark:text-sky-400">{lessonCountText(t.modules.reduce((n, m) => n + m.lessons.length, 0), countReadyLessons(t, admin))}</span>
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
  );
}
