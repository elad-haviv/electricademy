"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Captions, Check, ChevronLeft, ChevronRight, Download, FileText } from "lucide-react";
import { buttonClass, cn } from "@electricademy/ui";
import { clock, megabytes } from "@/lib/videoFiles";
import type { LessonVideo, UnitVideos } from "@/lib/videos";
import { readSaved, save } from "./position";

const RATES = [1, 1.25, 1.5, 2];
const chip = "inline-flex min-h-11 items-center gap-2 rounded-full px-3.5 text-sm font-semibold ring-1 transition";
const chipOff = "bg-white text-slate-700 ring-slate-300 hover:ring-brand-500 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700";
const chipOn = "bg-brand-700 text-white ring-brand-700 dark:bg-brand-600";

function showCaptions(video: HTMLVideoElement | null, on: boolean) {
  const track = video?.textTracks[0];
  if (track) track.mode = on ? "showing" : "hidden";
}

const download = (src: string, name: string) => `${src}&download=1&name=${encodeURIComponent(name)}`;

export interface UnitLink {
  title: string;
  href: string;
}

/** The videos of a unit, one after the other: a single <video>, so a phone lets the next lesson start by itself. */
export function UnitPlayer({ id, title, unit, first, previousUnit, nextUnit }: { /** "<track>/<module>" */ id: string; /** Of the unit. */ title: string; unit: UnitVideos; first: number; previousUnit: UnitLink | null; nextUnit: UnitLink | null }) {
  const { videos, film } = unit;
  const video = useRef<HTMLVideoElement>(null);
  const [index, setIndex] = useState(first);
  const [rate, setRate] = useState(1);
  const [captions, setCaptions] = useState(false);
  const [watched, setWatched] = useState<ReadonlySet<string>>(new Set());
  const [finished, setFinished] = useState(false);
  const [broken, setBroken] = useState(false);
  const goOn = useRef(false);
  const current = videos[index]!;
  const key = `${id}/${current.lesson}`;

  useEffect(() => {
    const saved = readSaved();
    // what this browser remembers is known only after the page is there
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved.rate) setRate(saved.rate);
    setWatched(new Set(videos.filter((v) => saved.at[`${id}/${v.lesson}`]?.[1]).map((v) => v.lesson)));
  }, [id, videos]);

  const open = useCallback(
    (i: number, play: boolean) => {
      if (!videos[i]) return;
      goOn.current = play;
      setFinished(false);
      setBroken(false);
      setIndex(i);
      window.history.replaceState(null, "", `?lesson=${videos[i].lesson}`);
    },
    [videos],
  );

  // a new lesson: from where it was stopped, and playing when the one before it was
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    v.load();
    if (goOn.current) void v.play().catch(() => {});
  }, [index]);

  // a film may fail before the page is ready to hear about it
  useEffect(() => {
    if (video.current?.error) setBroken(true);
  }, []);

  useEffect(() => {
    if (video.current) video.current.defaultPlaybackRate = video.current.playbackRate = rate;
  }, [rate, index]);

  useEffect(() => {
    showCaptions(video.current, captions);
  }, [captions, index]);

  // the buttons of the lock screen, of headphones and of a car
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title: current.title, artist: "אלקטריקדמי", artwork: [{ src: current.poster, type: "image/jpeg", sizes: "1280x720" }] });
    navigator.mediaSession.setActionHandler("nexttrack", videos[index + 1] ? () => open(index + 1, true) : null);
    navigator.mediaSession.setActionHandler("previoustrack", videos[index - 1] ? () => open(index - 1, true) : null);
    return () => {
      navigator.mediaSession.setActionHandler("nexttrack", null);
      navigator.mediaSession.setActionHandler("previoustrack", null);
    };
  }, [current, index, open, videos]);

  const resume = () => {
    const v = video.current;
    const [at, done] = readSaved().at[key] ?? [0, false];
    if (v && !done && at > 5 && at < current.duration - 8) v.currentTime = at;
  };
  const lastSave = useRef(0);
  const keep = (force: boolean) => {
    const v = video.current;
    if (!v || (!force && Math.abs(v.currentTime - lastSave.current) < 5) || !v.currentTime) return;
    lastSave.current = v.currentTime;
    save({ lesson: key, seconds: v.currentTime });
  };
  const ended = () => {
    save({ lesson: key, seconds: 0, done: true });
    setWatched((w) => new Set(w).add(current.lesson));
    if (videos[index + 1]) open(index + 1, true);
    else setFinished(true);
  };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="min-w-0 space-y-4">
        <div dir="ltr" className="-mx-4 overflow-hidden bg-black sm:mx-0 sm:rounded-2xl">
          <video
            ref={video}
            src={current.src}
            poster={current.poster}
            controls
            playsInline
            preload="metadata"
            aria-label={current.title}
            className="aspect-video w-full"
            onLoadedMetadata={resume}
            onTimeUpdate={() => keep(false)}
            onPause={() => keep(true)}
            onEnded={ended}
            onError={() => setBroken(true)}
            onRateChange={(e) => {
              const now = e.currentTarget.playbackRate;
              if (now !== rate) setRate(now);
            }}
          >
            {current.captions && <track key={current.captions} kind="captions" srcLang="he" label="עברית" src={current.captions} onLoad={() => showCaptions(video.current, captions)} />}
          </video>
        </div>

        {broken && (
          <div role="alert" className="rounded-xl bg-amber-50 p-4 text-amber-950 ring-1 ring-amber-300 dark:bg-amber-950/50 dark:text-amber-100 dark:ring-amber-800">
            <p className="font-semibold">הסרטון לא נטען. אולי אין קליטה, או שהעמוד פתוח כבר זמן רב.</p>
            {/* a new page brings new addresses, and the film goes on from where it was */}
            <button type="button" onClick={() => window.location.reload()} className={buttonClass("primary", "mt-3 min-h-11")}>
              לנסות שוב
            </button>
          </div>
        )}

        <div aria-live="polite">
          <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">
            שיעור {index + 1} מתוך {videos.length} · {clock(current.duration)} דק׳
          </p>
          <h2 className="text-xl font-bold">{current.title}</h2>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => open(index - 1, true)} disabled={!videos[index - 1]} className={buttonClass("secondary", "min-h-12 disabled:opacity-45")}>
            <ChevronRight aria-hidden className="size-5" /> הקודם
          </button>
          <button type="button" onClick={() => open(index + 1, true)} disabled={!videos[index + 1]} className={buttonClass("primary", "min-h-12 disabled:opacity-45")}>
            הבא <ChevronLeft aria-hidden className="size-5" />
          </button>
        </div>

        {finished && (
          <p role="status" className="rounded-xl bg-emerald-50 p-4 font-semibold text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-100">
            סיימתם לצפות ביחידה.{" "}
            {nextUnit && (
              <Link href={nextUnit.href} className="underline underline-offset-4">
                ליחידה הבאה: {nextUnit.title}
              </Link>
            )}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="מהירות" className="flex gap-1.5">
            {RATES.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={rate === r}
                onClick={() => {
                  setRate(r);
                  save({ rate: r });
                }}
                className={cn(chip, "tabular-nums", rate === r ? chipOn : chipOff)}
              >
                <bdi dir="ltr">×{r}</bdi>
              </button>
            ))}
          </div>
          {current.captions && (
            <button type="button" aria-pressed={captions} onClick={() => setCaptions(!captions)} className={cn(chip, captions ? chipOn : chipOff)}>
              <Captions aria-hidden className="size-4" /> כתוביות
            </button>
          )}
          <Link href={`/tracks/${key}`} className={cn(chip, chipOff)}>
            <FileText aria-hidden className="size-4" /> השיעור הכתוב
          </Link>
        </div>

        <section aria-labelledby="offline" className="rounded-xl bg-slate-100 p-4 dark:bg-slate-900">
          <h3 id="offline" className="font-bold">
            לצפייה בלי קליטה
          </h3>
          <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">מורידים לפני היציאה, והקובץ נשאר במכשיר.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {film && (
              <a href={download(film.src, title)} className={cn(chip, chipOn)}>
                <Download aria-hidden className="size-4" /> כל היחידה, {megabytes(film.size)}
              </a>
            )}
            <a href={download(current.src, `${title} - ${current.title}`)} className={cn(chip, chipOff)}>
              <Download aria-hidden className="size-4" /> השיעור הזה, {megabytes(current.size)}
            </a>
          </div>
        </section>

        {current.chapters.length > 1 && (
          <details className="rounded-xl ring-1 ring-slate-200 dark:ring-slate-800">
            <summary className="flex min-h-12 cursor-pointer items-center px-4 font-bold">מה יש בשיעור</summary>
            <ol className="px-2 pb-2">
              {current.chapters.map((c) => (
                <li key={c.t}>
                  <button
                    type="button"
                    onClick={() => {
                      const v = video.current;
                      if (!v) return;
                      v.currentTime = c.t;
                      void v.play().catch(() => {});
                    }}
                    className="flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-start text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <span className="w-10 shrink-0 text-slate-600 tabular-nums dark:text-slate-400">{clock(c.t)}</span>
                    {c.title}
                  </button>
                </li>
              ))}
            </ol>
          </details>
        )}
      </div>

      <nav aria-label="שיעורי היחידה" className="space-y-3 lg:sticky lg:top-20">
        <ol className="space-y-1.5">
          {videos.map((v, i) => (
            <li key={v.lesson}>
              <Row video={v} number={i + 1} here={i === index} watched={watched.has(v.lesson)} onOpen={() => open(i, true)} />
            </li>
          ))}
        </ol>
        <div className="flex flex-col gap-1 text-sm font-semibold text-brand-700 dark:text-brand-300">
          {nextUnit && (
            <Link href={nextUnit.href} className="inline-flex min-h-11 items-center hover:underline">
              היחידה הבאה: {nextUnit.title}
            </Link>
          )}
          {previousUnit && (
            <Link href={previousUnit.href} className="inline-flex min-h-11 items-center hover:underline">
              היחידה הקודמת: {previousUnit.title}
            </Link>
          )}
        </div>
      </nav>
    </div>
  );
}

function Row({ video: v, number, here, watched, onOpen }: { video: LessonVideo; number: number; here: boolean; watched: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-current={here ? "true" : undefined}
      className={cn("flex w-full items-center gap-3 rounded-xl p-2 text-start ring-1 transition", here ? "bg-brand-50 ring-brand-500 dark:bg-brand-950" : "ring-transparent hover:bg-slate-100 dark:hover:bg-slate-900")}
    >
      {/* the poster comes from a signed address, so it is not for the image optimizer */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={v.poster} alt="" width={112} height={63} loading="lazy" className="aspect-video w-28 shrink-0 rounded-lg bg-slate-200 dark:bg-slate-800" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">
          {number}. {v.title}
        </span>
        <span className="flex items-center gap-1.5 text-xs text-slate-600 tabular-nums dark:text-slate-400">
          {clock(v.duration)}
          {watched && (
            <span className="inline-flex items-center gap-0.5 font-semibold text-emerald-700 dark:text-emerald-400">
              <Check aria-hidden className="size-3.5" /> נצפה
            </span>
          )}
        </span>
      </span>
    </button>
  );
}
