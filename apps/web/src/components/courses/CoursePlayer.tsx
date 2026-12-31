"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { buttonClass, cn } from "@electricademy/ui";
import { ReportButton } from "@/components/feedback/ReportButton";
import { HiddenBadge } from "@/components/HiddenBadge";
import { Modal } from "@/components/Modal";
import type { CourseState } from "@/lib/courses/progress";
import { doneLessons, hashOf, placeHref, placeOf, toolTitle, TOOLS_MODULE, type Place } from "@/lib/courses/trackPlaces";

/**
 * A lesson of a track made of a course app: the site's bar and lesson list around the course's own screen, in a frame
 * that stays mounted while the learner moves between lessons (a reload would drop a quiz in progress).
 * The frame is of this origin. The player catches the course's links, keeps the page's address in step with the
 * course's route, and shows what the course's own bars (hidden by ?embed=1) would have said.
 */

export interface PlayerModule {
  slug: string;
  label?: string;
  title: string;
  lessons: { slug: string; title: string; minutes?: number }[];
}

/** The part of the course engine (content/courses/<slug>/js/core.js) that the player uses. */
interface Engine {
  ready?: boolean;
  S: CourseState & { owner?: string };
  save: (opts?: { replace?: boolean }) => void;
  go: (hash: string) => void;
  render: () => void;
  hostbar: () => void;
  openSettings: () => void;
}
interface HostStatus {
  text: string;
  href?: string;
  label?: string;
}
type CourseWindow = Window & { COURSE?: Engine; COURSE_HOST?: { status?: () => HostStatus | null } };

export function CoursePlayer({
  track,
  course,
  appHref,
  modules,
  initialHash,
  initialDone,
  finalPass,
}: {
  track: { slug: string; title: string; public?: boolean };
  course: string;
  appHref: string;
  modules: PlayerModule[];
  initialHash: string;
  initialDone: string[];
  finalPass: number;
}) {
  const router = useRouter();
  const pathname = usePathname() ?? "/";
  // Kept here and not read from usePathname: after a refresh, the router no longer follows Back between entries made by pushState.
  const [path, setPath] = useState(pathname);
  const [, , , moduleSlug = "", lessonSlug = ""] = path.split("/");
  const frame = useRef<HTMLIFrameElement>(null);
  // the first address only: from here on the frame is moved, never reloaded
  const [src] = useState(`${appHref}?embed=1${initialHash}`);
  const [done, setDone] = useState(() => new Set(initialDone));
  const [status, setStatus] = useState<HostStatus | null>(null);
  const [list, setList] = useState(false);
  const [covered, setCovered] = useState(false);
  const listButton = useRef<HTMLButtonElement>(null);
  const settingsButton = useRef<HTMLButtonElement>(null);
  const trackHref = `/tracks/${track.slug}`;

  /** Set by a reset of the progress until the server has it: the reset count before it. */
  const resetFrom = useRef<number | null>(null);
  const epoch = useRef(0);

  const win = () => frame.current?.contentWindow as CourseWindow | null | undefined;

  /** Goes to a route of the course: one history entry for each lesson, none for the screens inside it. */
  const go = useCallback(
    (hash: string) => {
      const w = frame.current?.contentWindow as CourseWindow | null | undefined;
      if (!w) return;
      if (/^#\/certificate/.test(hash)) {
        // printed from a page of its own: a phone prints the outer page, not the frame
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- the course app is not a Next.js page
        window.location.assign(`${appHref}${hash}`);
        return;
      }
      const place = placeOf(course, hash);
      if (!place) {
        router.push(trackHref);
        return;
      }
      const href = placeHref(track.slug, place);
      if (href.split("?")[0] === window.location.pathname) window.history.replaceState(null, "", href);
      else window.history.pushState(null, "", href);
      setPath(window.location.pathname);
      if (w.location.hash === hash) w.COURSE?.render();
      else w.location.replace(w.location.href.split("#")[0] + hash);
    },
    [appHref, course, router, track.slug, trackHref],
  );

  // Joins the course once it has started, and lets go of it on the way out.
  useEffect(() => {
    let detach = () => {};
    const attach = () => {
      const w = frame.current?.contentWindow as CourseWindow | null | undefined;
      let engine: Engine | undefined;
      try {
        // signed out, or the subscription ended: the frame was sent to a page of the site, which belongs in the window
        if (w && w.location.href !== "about:blank" && !w.location.pathname.startsWith("/course-app/")) {
          window.location.assign(w.location.href);
          return true;
        }
        engine = w?.COURSE;
      } catch {
        return false;
      }
      if (!w || !engine?.ready) return false;
      const C = engine;
      const doc = w.document;
      const progress = () => setDone(doneLessons(C.S, modules, finalPass));
      const save = C.save;
      epoch.current = C.S.epoch ?? 0;
      C.save = (opts) => {
        if (opts?.replace) resetFrom.current = epoch.current;
        else epoch.current = C.S.epoch ?? epoch.current;
        save(opts);
        progress();
      };
      C.go = go;
      C.hostbar = () => setStatus(w.COURSE_HOST?.status?.() ?? null);
      C.hostbar();
      progress();

      const click = (e: MouseEvent) => {
        const a = (e.target as Element | null)?.closest?.("a[href]");
        if (!a || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        const href = a.getAttribute("href")!;
        if (href.startsWith("#/")) {
          e.preventDefault();
          if (a.getAttribute("target") === "_blank") {
            const place = placeOf(course, href);
            window.open(place ? placeHref(track.slug, place) : trackHref, "_blank", "noopener");
          } else go(href);
        } else if (href.startsWith("/")) {
          e.preventDefault();
          window.location.assign(href);
        }
      };
      // moves the course makes by itself, such as the arrow keys between screens
      const moved = () => {
        const place = placeOf(course, w.location.hash);
        if (!place) return router.push(trackHref);
        const href = placeHref(track.slug, place);
        if (href !== window.location.pathname + window.location.search) window.history.replaceState(null, "", href);
        setPath(window.location.pathname);
      };
      doc.addEventListener("click", click);
      w.addEventListener("hashchange", moved);
      // a sheet of the course covers the frame only, so the bar around it rests too
      let sheet = false;
      const watch = new MutationObserver(() => {
        const open = !!doc.querySelector(".sheet-bg");
        if (open !== sheet) setCovered((sheet = open));
      });
      watch.observe(doc.body, { childList: true });
      detach = () => {
        doc.removeEventListener("click", click);
        w.removeEventListener("hashchange", moved);
        watch.disconnect();
      };
      return true;
    };
    if (attach()) return () => detach();
    const timer = setInterval(() => attach() && clearInterval(timer), 60);
    return () => {
      clearInterval(timer);
      detach();
    };
  }, [course, finalPass, go, modules, router, track.slug, trackHref]);

  // Back and forward: the address changed, and the course follows.
  useEffect(() => {
    const back = () => {
      const w = frame.current?.contentWindow as CourseWindow | null | undefined;
      const [, , slug, module, lesson] = window.location.pathname.split("/");
      if (!w || slug !== track.slug || !module || !lesson) return;
      setPath(window.location.pathname);
      const screen = Number(new URLSearchParams(window.location.search).get("screen")) || undefined;
      const hash = hashOf(course, { module, lesson, screen });
      const now = placeOf(course, w.location.hash);
      if (hash && (!now || placeHref(track.slug, now) !== window.location.pathname + window.location.search)) w.location.replace(w.location.href.split("#")[0] + hash);
    };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, [course, track.slug]);

  // The course sends its changes after a short wait. On the way out they go at once, and the page behind shows them.
  useLayoutEffect(() => {
    const f = frame.current;
    return () => {
      const S = (f?.contentWindow as CourseWindow | null | undefined)?.COURSE?.S;
      if (!S) return;
      // a reset the server has not confirmed (it raises the count) goes as a reset, or the old progress would be merged back
      const replace = resetFrom.current !== null && (S.epoch ?? 0) <= resetFrom.current;
      const body = JSON.stringify({ state: S, owner: S.owner, replace });
      const send = (wait: number) =>
        fetch(`/api/courses/${course}/progress`, { method: "PUT", headers: { "Content-Type": "application/json" }, body })
          .then((r) => {
            if (r.status >= 500) throw new Error(String(r.status));
            router.refresh();
          })
          .catch(() => {
            if (wait <= 80_000) setTimeout(() => send(wait * 2), wait);
          });
      send(5000);
    };
  }, [course, router]);

  useEffect(() => {
    if (covered) return;
    if (document.activeElement === frame.current && settingsButton.current?.dataset.opened) settingsButton.current.focus();
    delete settingsButton.current?.dataset.opened;
  }, [covered]);

  const inTools = moduleSlug === TOOLS_MODULE;
  const chapterOf = inTools ? /^(?:chapter|cards)-(\d+)$/.exec(lessonSlug)?.[1] : undefined;
  const index = modules.findIndex((m) => m.slug === (chapterOf ? `ch-${chapterOf}` : moduleSlug));
  const chapter = modules[index];
  const lesson = inTools ? undefined : chapter?.lessons.find((l) => l.slug === lessonSlug);
  const title = lesson?.title ?? toolTitle(course, modules, lessonSlug) ?? track.title;
  const at = lesson ? chapter!.lessons.indexOf(lesson) : -1;
  const next: (Place & { title: string }) | null = !lesson
    ? null
    : chapter!.lessons[at + 1]
      ? { module: chapter!.slug, lesson: chapter!.lessons[at + 1]!.slug, title: chapter!.lessons[at + 1]!.title }
      : modules[index + 1]
        ? { module: modules[index + 1]!.slug, lesson: modules[index + 1]!.lessons[0]!.slug, title: modules[index + 1]!.title }
        : null;
  const where = chapter ? (chapter.label ? `פרק ${chapter.label}` : chapter.title) : "";

  useEffect(() => {
    document.title = `${title} · ${track.title} · Electricademy`;
  }, [title, track.title]);

  const visit = (place: Place) => {
    setList(false);
    const hash = hashOf(course, place);
    if (hash) go(hash);
  };

  const row = (place: Place, text: string, extra?: string) => {
    const here = place.module === moduleSlug && place.lesson === lessonSlug;
    const finished = done.has(`${place.module}/${place.lesson}`);
    return (
      <li key={`${place.module}/${place.lesson}`}>
        <a
          href={placeHref(track.slug, place)}
          aria-current={here ? "page" : undefined}
          onClick={(e) => {
            if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            visit(place);
          }}
          className={cn(
            "flex min-h-11 items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm",
            here ? "bg-brand-50 font-bold text-brand-800 dark:bg-brand-950 dark:text-brand-200" : "hover:bg-slate-100 dark:hover:bg-slate-800",
          )}
        >
          <span aria-hidden className={cn("grid size-5 shrink-0 place-items-center rounded-full text-xs font-bold", finished ? "bg-emerald-700 text-white" : "ring-2 ring-slate-400 ring-inset dark:ring-slate-500")}>
            {finished && "✓"}
          </span>
          <span className="min-w-0 flex-1">
            {text}
            {finished && <span className="sr-only"> (הושלם)</span>}
          </span>
          {extra && <span className="shrink-0 text-xs font-normal text-slate-600 dark:text-slate-400">{extra}</span>}
        </a>
      </li>
    );
  };
  const quiet = "inline-flex min-h-11 items-center px-2 text-sm font-semibold text-brand-700 underline dark:text-brand-300";
  const plainRow = (lessonName: string, text: string) => (
    <li key={lessonName}>
      <a
        href={placeHref(track.slug, { module: TOOLS_MODULE, lesson: lessonName })}
        aria-current={inTools && lessonSlug === lessonName ? "page" : undefined}
        onClick={(e) => {
          if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
          e.preventDefault();
          visit({ module: TOOLS_MODULE, lesson: lessonName });
        }}
        className={cn("flex min-h-11 items-center rounded-lg px-2 text-sm", inTools && lessonSlug === lessonName ? "bg-brand-50 font-bold text-brand-800 dark:bg-brand-950 dark:text-brand-200" : "hover:bg-slate-100 dark:hover:bg-slate-800")}
      >
        {text}
      </a>
    </li>
  );
  const contents = (
    <div className="space-y-4">
      {chapter && (
        <div>
          <p className="px-2 pb-1 font-bold">{chapter.label ? `פרק ${chapter.label}: ${chapter.title}` : chapter.title}</p>
          <ol>{chapter.lessons.map((l) => row({ module: chapter.slug, lesson: l.slug }, l.title, l.minutes ? `${l.minutes} דק׳` : undefined))}</ol>
          {chapter.label && (
            <ul>
              {plainRow(`cards-${chapter.label}`, "כרטיסיות הפרק")}
              {plainRow(`chapter-${chapter.label}`, "מטרות ומקורות")}
            </ul>
          )}
        </div>
      )}
      <div className="border-t border-slate-200 pt-3 dark:border-slate-700">
        <p className="px-2 pb-1 font-bold">כלים</p>
        <ul>
          {["review", "glossary", "search", "case", "record"].map((t) => plainRow(t, toolTitle(course, modules, t) ?? t))}
        </ul>
      </div>
      <div className="flex flex-wrap border-t border-slate-200 pt-2 dark:border-slate-700">
        <Link href={chapter ? `${trackHref}#module-${chapter.slug}` : trackHref} className={quiet}>
          לכל הפרקים
        </Link>
        {lesson && (
          <Link href={`/community/new?lesson=${encodeURIComponent(`${track.slug}/${moduleSlug}/${lessonSlug}`)}`} className={quiet}>
            שאלה על השיעור
          </Link>
        )}
        <ReportButton about={`lesson:${track.slug}/${moduleSlug}/${lessonSlug}`} spot={() => new URLSearchParams(window.location.search).get("screen") ?? undefined} className={cn(quiet, "gap-1.5 text-sm")} />
      </div>
    </div>
  );

  return (
    <div data-course-player className="flex h-dvh flex-col">
      <header inert={covered} className="on-dark flex items-center gap-2 bg-slate-900 px-2 py-1 text-sm text-white sm:gap-3 sm:px-4 dark:bg-slate-800">
        <Link href={chapter ? `${trackHref}#module-${chapter.slug}` : trackHref} className="inline-flex min-h-11 shrink-0 items-center gap-1 px-1 font-bold text-spark-300" aria-label={`חזרה למסלול ${track.title}`}>
          <span aria-hidden>→</span>
          <span className="max-sm:sr-only">למסלול</span>
        </Link>
        <h1 className="min-w-0 flex-1 truncate font-semibold">
          {where && where !== title && <span className="text-slate-300">{where} · </span>}
          {title}
        </h1>
        <span className="shrink-0 max-sm:hidden">
          <HiddenBadge item={track} />
        </span>
        <button
          ref={settingsButton}
          type="button"
          aria-label="גודל טקסט ותצוגה"
          onClick={(e) => {
            const w = win();
            if (!w?.COURSE) return;
            e.currentTarget.dataset.opened = "1";
            w.focus();
            w.COURSE.openSettings();
          }}
          className="grid size-11 shrink-0 place-items-center rounded-lg text-base font-extrabold hover:bg-white/10"
        >
          <span aria-hidden>Aa</span>
        </button>
        <button
          ref={listButton}
          type="button"
          aria-haspopup="dialog"
          onClick={(e) => {
            e.currentTarget.focus();
            setList(true);
          }}
          className="min-h-11 shrink-0 rounded-lg px-3 font-semibold ring-1 ring-white/40 ring-inset lg:hidden"
        >
          תוכן
        </button>
        {next && (
          <button type="button" title={next.title} onClick={() => visit(next)} className={buttonClass("spark", "min-h-10 shrink-0 max-lg:hidden")}>
            {next.module === moduleSlug ? "השיעור הבא" : "הפרק הבא"} ←
          </button>
        )}
      </header>
      {status && (
        <p role="status" className="bg-amber-100 px-4 py-2 text-sm text-amber-950">
          {status.text}{" "}
          {status.href && (
            <a href={status.href.startsWith("/login") ? `/login?callbackUrl=${encodeURIComponent(path)}` : status.href} className="font-bold underline">
              {status.label}
            </a>
          )}
        </p>
      )}
      <div className="flex min-h-0 flex-1">
        <nav inert={covered} aria-label="תוכן הפרק" className="hidden w-72 shrink-0 overflow-y-auto border-e border-slate-200 bg-white p-3 lg:block dark:border-slate-800 dark:bg-slate-900">
          {contents}
        </nav>
        <iframe ref={frame} src={src} title={`השיעור: ${title}`} className="h-full min-w-0 flex-1 border-0" />
      </div>
      {list && (
        <Modal title="תוכן" variant="sheet" returnFocus={listButton} onClose={() => setList(false)}>
          <nav aria-label="תוכן הפרק" className="max-h-[75dvh] overflow-y-auto overscroll-contain px-3 pb-4">
            {contents}
          </nav>
        </Modal>
      )}
    </div>
  );
}
