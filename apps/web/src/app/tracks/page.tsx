import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { Badge, Card } from "@electricademy/ui";
import { PageBanner } from "@/components/PageBanner";
import { countReadyLessons, FINISH_MODULE, TRACKS } from "@electricademy/content";
import { CourseCard } from "@/components/courses/CourseCard";
import { COURSES } from "@/lib/courses";
import { HiddenBadge } from "@/components/HiddenBadge";
import { lessonCountText } from "@/lib/lessonCount";
import { isAdmin, visibleTo } from "@/lib/visibility";

// Admins also see what is not public yet, so the page depends on who is asking.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "מסלולי לימוד" };

export default async function TracksPage() {
  const [admin, tracks, courses] = await Promise.all([isAdmin(), visibleTo(TRACKS), visibleTo(COURSES)]);
  return (
    <>
      <PageBanner title="מסלולי לימוד" subtitle="From Zero to Hero: מהיסודות ועד מערכות הספק ובחינות רישוי." image="/images/tracks/academic.webp" />
      <ol className="space-y-4">
        {tracks.map((t, i) => (
          <li key={t.slug}>
            <Link href={`/tracks/${t.slug}`}>
              <Card className="flex items-start gap-4 transition hover:ring-brand-400">
                <span className="relative aspect-[4/3] w-24 shrink-0 overflow-hidden rounded-xl bg-[#0d1a4a] sm:w-32">
                  <Image src={t.image} alt="" fill sizes="128px" className="object-cover" />
                </span>
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">שלב {i + 1}</span>
                    <h2 className="text-lg font-bold">{t.title}</h2>
                    {t.tier === "pro" ? <Badge tone="pro">Pro</Badge> : <Badge tone="success">חינם</Badge>}
                    <HiddenBadge item={t} />
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-400">{t.description}</p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {t.course ? `${t.modules.filter((m) => m.slug !== FINISH_MODULE).length} פרקים` : `${t.modules.length} מודולים`} · {lessonCountText(t.modules.reduce((n, m) => n + m.lessons.length, 0), countReadyLessons(t, admin))} · {t.audience}
                  </p>
                </div>
              </Card>
            </Link>
          </li>
        ))}
      </ol>
      <section className="mt-10 space-y-4">
        <div>
          <h2 className="text-2xl font-black">קורסים</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">קורסים שלמים ועצמאיים, מהפרק הראשון ועד מבחן גמר.</p>
        </div>
        {courses.map((c) => (
          <CourseCard key={c.slug} course={c} />
        ))}
      </section>
    </>
  );
}
