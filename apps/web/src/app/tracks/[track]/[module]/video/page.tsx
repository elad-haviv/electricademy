import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import type { Module, Track } from "@electricademy/content";
import { HiddenBadge } from "@/components/HiddenBadge";
import { Paywall } from "@/components/Paywall";
import { UnitPlayer, type UnitLink } from "@/components/video/UnitPlayer";
import { getModule } from "@/lib/edits/catalog";
import { getUnitVideos, videoAccess } from "@/lib/videos";
import { canView } from "@/lib/visibility";

// Reads the session and the folder of the videos on every request.
export const dynamic = "force-dynamic";

type Params = Promise<{ track: string; module: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const p = await params;
  const found = await getModule(p.track, p.module);
  return found && (await canView(found.track)) ? { title: `${found.module.title}, בווידאו`, description: found.module.description } : {};
}

const videoHref = (track: Track, m: Module) => `/tracks/${track.slug}/${m.slug}/video`;

/** All the videos of a unit, one after the other. */
export default async function UnitVideoPage({ params, searchParams }: { params: Params; searchParams: Promise<{ lesson?: string | string[] }> }) {
  const p = await params;
  const found = await getModule(p.track, p.module);
  if (!found) notFound();
  const { track, module } = found;
  const [access, unit] = [await videoAccess(track, module), await getUnitVideos(track, module)];
  if (access === "hidden" || !unit) notFound();

  const at = track.modules.findIndex((m) => m.slug === module.slug);
  const neighbour = async (list: Module[]): Promise<UnitLink | null> => {
    for (const m of list) if (await getUnitVideos(track, m)) return { title: m.title, href: videoHref(track, m) };
    return null;
  };
  const wanted = (await searchParams).lesson;
  const first = Math.max(0, unit.videos.findIndex((v) => v.lesson === wanted));
  const label = module.label ?? at + 1;
  return (
    <div className="space-y-5">
      <header>
        <nav aria-label="פירורי לחם" className="text-sm text-slate-500 dark:text-slate-400">
          <Link href={`/tracks/${track.slug}#module-${module.slug}`} className="inline-flex min-h-11 items-center text-brand-700 underline underline-offset-4 dark:text-brand-300">
            {track.title}
          </Link>
        </nav>
        <HiddenBadge item={track} />
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
          {label}. {module.title}
        </h1>
      </header>
      {access === "ok" ? (
        <UnitPlayer
          key={module.slug}
          id={`${track.slug}/${module.slug}`}
          title={module.title}
          unit={unit}
          first={first}
          previousUnit={await neighbour(track.modules.slice(0, at).reverse())}
          nextUnit={await neighbour(track.modules.slice(at + 1))}
        />
      ) : (
        <Paywall loggedIn={access === "locked"} callbackUrl={videoHref(track, module)} />
      )}
    </div>
  );
}
