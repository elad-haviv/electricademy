"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Pause, Play, Power, SkipForward } from "lucide-react";
import { buttonClass, cn } from "@electricademy/ui";
import { claim, redraw } from "@/lib/world/engine";
import { draw, SRC } from "@/lib/world/mimic";
import { isMoving, useMoving } from "@/lib/world/motion";
import { apply, describePlant, EQUIPMENT, normalPlant, OUTAGE, RETURN, type EquipmentKey, type Plant, type Step } from "@/lib/world/plant";
import type { Stop } from "@/lib/world/world";
import { MotionButton } from "./MotionButton";
import { turnable, useLive, useTurn } from "./Stage";

/** `normal` and `island` wait for the button; `outage` and `return` run their steps. */
type Mode = "normal" | "outage" | "island" | "return";

interface State {
  mode: Mode;
  /** The step that runs; -1 while none does. */
  step: number;
  /** The second half of the step is done. */
  half: boolean;
  /** null until the visitor chooses: the run goes on by itself unless movement is off. */
  paused: boolean | null;
  plant: Plant;
  look: EquipmentKey;
}

const stepsOf = (mode: Mode) => (mode === "normal" || mode === "outage" ? OUTAGE : RETURN);
const running = (mode: Mode) => mode === "outage" || mode === "return";
/** The part of a step after which its second half comes. */
const HALF = 0.62;

/** The state after the running step, or after the button that starts a run. */
function advance(s: State): State {
  const begin = !running(s.mode);
  const mode: Mode = s.mode === "normal" ? "outage" : s.mode === "island" ? "return" : s.mode;
  const steps = stepsOf(mode);
  const current = begin ? undefined : steps[s.step];
  const plant = begin ? (mode === "outage" ? normalPlant() : s.plant) : !s.half && current?.then ? apply(s.plant, current.then) : s.plant;
  const next = steps[begin ? 0 : s.step + 1];
  if (!next) return { ...s, mode: mode === "outage" ? "island" : "normal", step: -1, half: true, paused: null, plant };
  return { mode, step: begin ? 0 : s.step + 1, half: !next.then, paused: s.paused, plant: apply(plant, next.start), look: next.look };
}

export function Facility({ start, run, simulators }: { start: EquipmentKey; /** Starts with the grid's failure. */ run: boolean; simulators: Record<string, { href: string; name: string }> }) {
  const [state, setState] = useState<State>(() => {
    const rest: State = { mode: "normal", step: -1, half: true, paused: null, plant: normalPlant(), look: start };
    return run ? advance(rest) : rest;
  });
  const { mode, step, half, plant, look } = state;
  const moving = useMoving();
  const paused = state.paused ?? !moving;
  const steps = stepsOf(mode);
  const current: Step | undefined = running(mode) ? steps[step] : undefined;
  const item = EQUIPMENT.find((e) => e.key === look)!;

  const host = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const { angle, handlers, reset } = useTurn();
  const turns = useLive(host);
  const top = useRef<HTMLDivElement>(null);
  /** What the camera and the clock read on every frame, without going through React. */
  const live = useRef({ state, seconds: 0 });

  useEffect(() => {
    const l = live.current;
    if (l.state.step !== state.step || l.state.mode !== state.mode) l.seconds = 0;
    l.state = state;
    redraw();
  }, [state]);

  // the clock of the scenario. A step that waits for a breaker still gets there when the run is paused.
  useEffect(() => {
    if (!current) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.5, (now - last) / 1000);
      last = now;
      const l = live.current;
      if (!paused || !half) l.seconds += dt;
      if (!half && current.then && (l.seconds > current.seconds * HALF || !isMoving())) {
        setState((s) => (s.half ? s : { ...s, half: true, plant: apply(s.plant, current.then!) }));
        return;
      }
      if (!paused && l.seconds > current.seconds) {
        setState(advance);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [current, half, paused, step]);

  // the list follows the run, without moving the page
  useEffect(() => {
    const el = list.current;
    const li = el?.querySelector<HTMLElement>("[aria-current]");
    if (el && li) el.scrollTop = li.offsetTop - 60;
    else if (el) el.scrollTop = 0;
  }, [mode, step]);

  // while it runs, the equipment, the step and the diagram are in sight together
  const runs = Boolean(current);
  useEffect(() => {
    if (runs) top.current!.scrollIntoView({ behavior: isMoving() ? "smooth" : "auto" });
  }, [runs]);

  useEffect(() => {
    let cam: Stop | null = null;
    let turned: EquipmentKey | null = null;
    return claim(host.current!, {
      plant: () => live.current.state.plant,
      frame: (world, { t, dt, w, moving }) => {
        const s = live.current.state;
        const goal = world.STOPS[s.look]!;
        if (turned !== s.look) {
          turned = s.look;
          angle.current.yaw = angle.current.pitch = 0;
        }
        const far = (a: Stop) => Math.hypot(...a.p.map((v, i) => v - goal.p[i]!));
        if (!cam || !moving) cam = { ...goal, p: [...goal.p], t: [...goal.t] };
        const near = far(cam) < 9;
        const e = 1 - Math.exp(-dt * 3.1);
        const toward = (from: Stop["p"], to: Stop["p"]) => from.map((v, i) => v + (to[i]! - v) * e) as Stop["p"];
        cam = { p: toward(cam.p, goal.p), t: toward(cam.t, goal.t), li: near ? goal.li : cam.li, rim: near ? goal.rim : cam.rim };
        // a narrow picture needs a step back, and a long way needs room to pass the equipment
        const back = w < 700 ? 1.3 : 1;
        const out = cam.p.map((v, i) => cam!.t[i]! + (v - cam!.t[i]!) * back) as Stop["p"];
        out[2] += Math.min(1, far(cam) / 30) * 6;
        world.view({ ...cam, p: out }, angle.current.yaw + (moving ? Math.sin(t * 0.25) * 0.03 : 0), angle.current.pitch);
        world.shift(0, 0);
        const now = running(s.mode) ? stepsOf(s.mode)[s.step] : undefined;
        if (s.look === "sync") {
          const q = Math.min(1, live.current.seconds / ((now?.seconds ?? 1) * HALF));
          // less than one turn, and slower and slower: a quarter of a turn takes seconds when the breaker may close
          world.sync(now?.sync && moving ? -2 * (1 - q) - Math.PI * (1 - q) ** 1.6 : 0, Boolean(now?.sync));
        }
      },
    });
  }, [angle]);

  const onPick = (key: EquipmentKey) => {
    setState((s) => ({ ...s, look: key }));
    const box = host.current!.getBoundingClientRect();
    if (box.top < 64 || box.bottom > window.innerHeight) host.current!.scrollIntoView({ block: "center", behavior: isMoving() ? "smooth" : "auto" });
  };

  return (
    <>
      <div ref={top} className="grid scroll-mt-20 gap-3 lg:gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="contents lg:block lg:space-y-4">
          <div className="on-dark order-1 min-w-0 overflow-hidden rounded-2xl bg-[#0d1a4a] text-white dark:ring-1 dark:ring-slate-800">
            <div ref={host} {...(turns ? { ...turnable(item.name), ...handlers, onDoubleClick: reset } : {})} className={cn("relative overflow-hidden", turns && "cursor-grab touch-pan-y active:cursor-grabbing", current ? "h-44 sm:h-56" : "h-60 sm:h-80 xl:h-96")}>
              {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP, served as it is */}
              <img src={`/images/world/${look}.webp`} alt="" fetchPriority="high" draggable={false} className="absolute inset-0 size-full object-cover" />
              <MotionButton className="absolute end-3 top-3 z-10" />
            </div>
            {/* on a phone the list is out of sight, so the step that runs is told here */}
            {current && (
              <p aria-hidden className="min-h-36 p-4 leading-snug font-semibold lg:hidden">
                <b className="block text-sm text-spark-300">{current.at}</b>
                {current.text}
              </p>
            )}
            <div className={cn("p-4 sm:px-6 sm:pb-5", current && "max-lg:hidden lg:min-h-32")}>
              <h2 className="text-xl font-extrabold sm:text-2xl">{item.name}</h2>
              <p className="mt-1 max-w-3xl text-brand-100">{item.text}</p>
              {simulators[look] && (
                <Link href={simulators[look].href} className="mt-2 inline-flex min-h-11 items-center font-bold text-spark-300 underline underline-offset-4 hover:text-spark-200">
                  לסימולטור: {simulators[look].name}
                </Link>
              )}
            </div>
          </div>

          <OneLine plant={plant} className="order-3" />
        </div>

        <section aria-labelledby="outage-heading" className={cn("order-2 flex min-w-0 flex-col rounded-2xl bg-white ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800", current ? "p-3 lg:p-5" : "p-5")}>
          <h2 id="outage-heading" className={cn("text-balance text-2xl font-black", current && "max-lg:sr-only")}>
            {mode === "normal" || mode === "outage" ? "הפסקת חשמל, שלב אחר שלב" : "הרשת חוזרת, שלב אחר שלב"}
          </h2>
          <p className={cn("mt-1 text-sm text-slate-600 dark:text-slate-400", current && "max-lg:sr-only")}>הזמנים ברשימה אופייניים. ההדמיה מקוצרת.</p>
          <div className={cn("flex gap-2 lg:mt-4", !current && "mt-4")}>
            <button type="button" onClick={() => setState(advance)} className={buttonClass("primary", "min-h-12 flex-1")}>
              {current ? <SkipForward className="size-4.5 rtl:-scale-x-100" aria-hidden /> : <Power className="size-4.5" aria-hidden />}
              {mode === "normal" ? "להפיל את הרשת" : mode === "island" ? "להחזיר את הרשת" : "לשלב הבא"}
            </button>
            {current && (
              <button type="button" onClick={() => setState((s) => ({ ...s, paused: !paused }))} className={buttonClass("secondary", "min-h-12 flex-1")}>
                {paused ? <Play className="size-4.5" aria-hidden /> : <Pause className="size-4.5" aria-hidden />}
                {paused ? "להמשיך" : "לעצור כאן"}
              </button>
            )}
          </div>
          <p className="sr-only" aria-live="polite">
            {current ? `שלב ${step + 1} מתוך ${steps.length}, ${current.at}: ${current.text}` : mode === "island" ? "המתקן כולו עובד על הגנרטורים." : ""}
          </p>
          <ol ref={list} className="relative mt-4 max-lg:hidden lg:h-0 lg:min-h-80 lg:flex-auto lg:overflow-y-auto" tabIndex={0} aria-label="שלבי התרחיש">
            {steps.map((s, i) => {
              const state = !current || i > step ? "next" : i === step ? "now" : "done";
              return (
                <li key={s.at + s.look} aria-current={state === "now" ? "step" : undefined} className={cn("relative py-2.5 ps-6 leading-snug", state === "now" ? "font-semibold" : "text-slate-600 dark:text-slate-400")}>
                  <span
                    aria-hidden
                    className={cn("absolute start-1 top-4 size-2.5 rounded-full", state === "now" ? "bg-spark-400 ring-4 ring-spark-400/40" : state === "done" ? "bg-brand-600 dark:bg-brand-400" : "bg-slate-300 dark:bg-slate-600")}
                  />
                  <b className="block text-sm text-brand-700 dark:text-brand-300">{s.at}</b>
                  {s.text}
                </li>
              );
            })}
          </ol>
        </section>
      </div>

      <h2 className="mt-8 text-2xl font-black">הציוד מקרוב</h2>
      <div role="group" aria-label="בחירת ציוד" className="-mx-4 mt-3 flex gap-3 overflow-x-auto px-4 py-2 lg:mx-0 lg:grid lg:grid-cols-6 lg:overflow-visible lg:px-0 xl:grid-cols-11">
        {EQUIPMENT.map((e) => (
          <button
            key={e.key}
            type="button"
            aria-pressed={e.key === look}
            onClick={() => onPick(e.key)}
            className="group w-28 shrink-0 rounded-xl text-sm leading-tight font-semibold hover:text-brand-700 aria-pressed:text-brand-700 lg:w-auto dark:hover:text-brand-300 dark:aria-pressed:text-brand-300"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP, served as it is */}
            <img
              src={`/images/world/${e.key}-thumb.webp`}
              alt=""
              width={300}
              height={240}
              loading="lazy"
              className="mb-2 aspect-[5/4] w-full rounded-xl object-cover ring-brand-600 ring-offset-2 ring-offset-slate-50 group-aria-pressed:ring-3 dark:ring-brand-400 dark:ring-offset-slate-950"
            />
            {e.name}
          </button>
        ))}
      </div>
    </>
  );
}

/** The SCADA panel: the same one-line diagram as on the control room's wall. */
function OneLine({ plant, className }: { plant: Plant; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const now = useRef(plant);

  useEffect(() => {
    now.current = plant;
  }, [plant]);

  useEffect(() => {
    const el = canvas.current!;
    const c = el.getContext("2d")!;
    let raf = 0;
    let last = -1e9;
    let drawn: Plant | null = null;
    let visible = true;
    const paint = (t: number) => {
      raf = requestAnimationFrame(paint);
      // about 20 frames a second are plenty for dashes
      if (!visible || t - last < 45 || (drawn === now.current && !isMoving())) return;
      last = t;
      drawn = now.current;
      const scale = Math.min(2, window.devicePixelRatio);
      const w = Math.round(el.clientWidth * scale);
      const h = Math.round(el.clientHeight * scale);
      if (el.width !== w || el.height !== h) {
        el.width = w;
        el.height = h;
      }
      draw(c, w, h, drawn, isMoving() ? t / 1000 : 0);
    };
    const seen = new IntersectionObserver((entries) => void (visible = Boolean(entries.at(-1)?.isIntersecting)));
    // a new size or the site's font: draw again even when nothing moves
    const again = () => void (drawn = null);
    const size = new ResizeObserver(again);
    void document.fonts.ready.then(again);
    seen.observe(el);
    size.observe(el);
    raf = requestAnimationFrame(paint);
    return () => {
      cancelAnimationFrame(raf);
      seen.disconnect();
      size.disconnect();
    };
  }, []);

  return (
    <section aria-labelledby="scada-heading" className={cn("on-dark min-w-0 overflow-hidden rounded-2xl bg-[#0b1430] text-white dark:ring-1 dark:ring-slate-800", className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-1 px-5 pt-4">
        <h2 id="scada-heading" className="text-xl font-extrabold">
          מסך ה־SCADA
        </h2>
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {[
            [SRC.grid, "רשת"],
            [SRC.gen, "גנרטורים"],
            [SRC.bat, "מצברים"],
          ].map(([color, name]) => (
            <li key={name} className="flex items-center gap-2">
              <span aria-hidden className="h-1 w-5 rounded-full" style={{ background: color }} />
              {name}
            </li>
          ))}
          <li>ריבוע מלא: מפסק סגור. ריק: פתוח</li>
        </ul>
      </div>
      <canvas ref={canvas} role="img" aria-label={`תרשים חד־קווי. ${describePlant(plant)}`} className="my-2 block h-64 w-full [direction:ltr] sm:h-80" />
    </section>
  );
}
