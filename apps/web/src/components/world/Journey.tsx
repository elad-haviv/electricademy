"use client";

import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { cn } from "@electricademy/ui";
import { FlowEngineWidget } from "@/components/home/FlowEngineWidget";
import { busLive, FEEDERS, feederLive, INITIAL, type Network } from "@/lib/flowEngineDemo";
import { claim, redraw } from "@/lib/world/engine";
import { isMoving } from "@/lib/world/motion";
import { normalPlant, type Plant } from "@/lib/world/plant";
import type { Stop } from "@/lib/world/world";
import { MotionButton } from "./MotionButton";

export interface JourneyStop {
  /** A camera stop, and the name of its picture in /images/world. */
  key: string;
  volts: number;
  name: string;
  /** Its text, over the picture. */
  panel: ReactNode;
}

/** The site header's height: what sticks, sticks under it. */
const HEADER = 64;

const ease = (x: number) => x * x * (3 - 2 * x);

/** How far the subject moves aside for the text, by stop: on a wide screen and on a phone. */
const SHIFT: Record<string, [number, number]> = {
  hero: [0.06, 0],
  sub: [0.07, 0],
  pole: [0.02, -0.35],
  station: [0.13, 0.02],
  lv: [0.17, 0],
  backup: [0.16, 0.02],
  loads: [0.09, -0.03],
  scada: [0.11, 0],
  flat: [0.1, -0.09],
};

const voltsText = (v: number): [string, string] => (v >= 1000 ? [v >= 1e5 ? String(Math.round(v / 1000)) : (v / 1000).toFixed(v < 1e4 ? 1 : 0), "kV"] : [String(Math.round(v)), "V"]);
const voltsSpoken = (v: number) => (v >= 1000 ? `${v / 1000} קילו־וולט` : `${v} וולט`);

/** The small network of Flow Engine as the board behind it shows it. */
const boardOf = (net: Network): Plant => {
  const on = FEEDERS.map((f) => feederLive(net, f));
  return { ...normalPlant(), q1: busLive(net), q2: busLive(net), f: { light: on[0]!, ups: true, chill: on[1]!, pump: on[2]! } };
};

/**
 * The home page's opening: the page scrolls, and the camera follows the line from the power station down to the socket.
 * The stops are an ordinary list that reads top to bottom with no script at all. The script adds the camera, the fading
 * and the voltage. `plain` (for the site's managers, who type over the texts in place) leaves the fading out.
 */
export function Journey({ stops, plain = false, picture, tools }: { stops: JourneyStop[]; plain?: boolean; /** The owner's own picture for the first stop; "" for none. Left out: the 3D's. */ picture?: string; tools?: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const cover = useRef<HTMLDivElement>(null);
  const number = useRef<HTMLSpanElement>(null);
  const unit = useRef<HTMLSpanElement>(null);
  const line = useRef<HTMLOListElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const board = useRef<Plant>(boardOf(INITIAL));
  const onNetwork = useCallback((net: Network) => {
    board.current = boardOf(net);
    redraw();
  }, []);

  useEffect(() => {
    const el = root.current!;
    const stage = host.current!;
    const keys = stops.map((s) => s.key);
    const normal = normalPlant();
    const sections = [...el.querySelectorAll<HTMLElement>("[data-stop]")];
    const panels = sections.map((s) => s.querySelector<HTMLElement>("[data-panel]")!);
    const marks = [...line.current!.querySelectorAll("a")];
    const pictures = [...stage.querySelectorAll<HTMLImageElement>("[data-poster]")];
    let tops: number[] = [];
    let heights: number[] = [];
    let high = 1;
    let at = 0; // where the camera is: index + fraction
    let near = -1;
    let pointer = 0;
    let frame = 0;

    const showPictures = () =>
      pictures.forEach((p, j) => {
        if (Math.abs(j - near) < 2 && stage.dataset.live === undefined) p.hidden = false;
        p.style.opacity = j === near ? "1" : "0";
      });
    const measure = () => {
      tops = sections.map((s) => s.offsetTop);
      heights = sections.map((s) => s.offsetHeight);
      high = stage.clientHeight || 1;
      follow();
    };
    const follow = () => {
      frame = 0;
      const y = HEADER - el.getBoundingClientRect().top;
      let i = 0;
      tops.forEach((t, j) => {
        if (t <= y + 1) i = j;
      });
      const h = heights[i]! / high;
      // the camera stays until the text was read: most of the way, and all of it for a text taller than the screen
      const hold = Math.max((h - 1) * 0.75, Math.min(h - 0.5, (panels[i]!.parentElement!.offsetHeight - window.innerHeight + HEADER) / high + 0.1));
      const k = i < stops.length - 1 ? Math.max(0, Math.min(1, ((y - tops[i]!) / high - hold) / (h - hold))) : 0;
      at = i + k;
      if (!plain)
        panels.forEach((p, j) => {
          const d = at - j;
          // what the keyboard is on never fades
          const o = p.contains(document.activeElement) && document.activeElement!.matches(":focus-visible") ? 1 : Math.max(0, Math.min(1, 1 - (Math.abs(d) - 0.12) * (d > 0 ? 5 : 3.4)));
          p.style.opacity = String(o);
          p.style.pointerEvents = o < 0.5 ? "none" : "";
        });
      const a = stops[i]!.volts;
      const b = stops[Math.min(stops.length - 1, i + 1)]!.volts;
      const e = ease(k);
      const [n, u] = voltsText(Math.exp(Math.log(a) * (1 - e) + Math.log(b) * e));
      number.current!.textContent = n;
      unit.current!.textContent = u;
      // a text taller than a phone's screen passes under the strip, and not through it
      strip.current!.toggleAttribute("data-solid", panels[i]!.getBoundingClientRect().top < HEADER + 92);
      line.current!.style.setProperty("--done", String(at / (stops.length - 1)));
      if (cover.current) cover.current.style.opacity = String(Math.max(0, 1 - at * 2.5));
      const now = Math.round(at);
      if (now !== near) {
        near = now;
        marks.forEach((m, j) => (j === near ? m.setAttribute("aria-current", "true") : m.removeAttribute("aria-current")));
        // the picture under the 3D: this stop's, with its neighbours ready. Not fetched at all once the 3D is there.
        showPictures();
      }
      redraw();
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(follow);
    };
    const onPointer = (e: globalThis.PointerEvent) => {
      if (e.pointerType === "mouse") pointer = e.clientX / window.innerWidth - 0.5;
    };

    const size = new ResizeObserver(measure);
    size.observe(el);
    size.observe(stage);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onPointer, { passive: true });
    el.addEventListener("focusin", onScroll);
    el.addEventListener("focusout", onScroll);

    const box = labels.current!;
    let shown = "";
    const release = claim(stage, {
      plant: () => (keys[Math.round(at)] === "lv" ? board.current : normal),
      frame: (world, { t, w, moving }) => {
        // without movement the camera stands at a stop, and does not fly between two
        const f = moving ? at : Math.round(at);
        const small = w < 768;
        world.go(keys, f, moving ? t + pointer * 6 : 0);
        const i = Math.min(keys.length - 2, Math.floor(f));
        const of = (j: number) => SHIFT[keys[j]!]?.[small ? 1 : 0] ?? 0;
        world.shift(of(i) + (of(i + 1) - of(i)) * ease(f - i), small ? 0.2 : 0);
      },
      drawn: (world) => {
        const key = keys[Math.round(at)]!;
        const names = world.STOPS[key]!.l ?? [];
        if (key !== shown) {
          shown = key;
          box.replaceChildren(...names.map(([text]) => Object.assign(document.createElement("span"), { textContent: text })));
        }
        place(box, names, world.project, stage, !isMoving() || Math.abs(at - Math.round(at)) < 0.1);
      },
      gone: () => {
        box.replaceChildren();
        shown = "";
        showPictures();
      },
    });
    measure();
    return () => {
      release();
      cancelAnimationFrame(frame);
      size.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onPointer);
      el.removeEventListener("focusin", onScroll);
      el.removeEventListener("focusout", onScroll);
      for (const p of panels) p.style.opacity = p.style.pointerEvents = "";
    };
  }, [stops, plain]);

  return (
    // as wide as the window, out of the page's own margins (body clips what a scroll bar's width leaves over)
    <div ref={root} data-journey className="on-dark relative -mt-6 mx-[calc(50%-50vw)] bg-[#020617] text-white">
      <div className="sticky top-16 isolate h-[calc(100lvh-4rem)] overflow-hidden">
        <div ref={host} aria-hidden className="absolute inset-0 -z-20 bg-[#0d1a4a]">
          {stops.map((s, i) => (
            <picture key={s.key}>
              <source media="(max-width: 767px)" srcSet={`/images/world/journey-${s.key}-phone.webp`} />
              { }
              <img data-poster hidden={i > 0} src={`/images/world/journey-${s.key}.webp`} alt="" fetchPriority={i === 0 ? "high" : undefined} loading={i === 0 ? undefined : "lazy"} className="absolute inset-0 size-full object-cover" style={{ opacity: i === 0 ? 1 : 0 }} />
            </picture>
          ))}
        </div>
        {picture !== undefined && (
          <div ref={cover} aria-hidden className="absolute inset-0 -z-10 bg-[#0d1a4a]">
            {/* eslint-disable-next-line @next/next/no-img-element -- the owner's picture, served as it is */}
            {picture && <img src={picture} alt="" className="absolute inset-0 size-full object-cover" />}
          </div>
        )}
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgba(4,10,34,.96)_12%,rgba(4,10,34,.8)_40%,transparent_62%),linear-gradient(to_bottom,rgba(4,10,34,.85),rgba(4,10,34,.55)_17%,transparent_24%)] md:bg-[linear-gradient(to_left,rgba(4,10,34,.95),rgba(4,10,34,.76)_32%,transparent_54%),linear-gradient(to_right,rgba(4,10,34,.94),rgba(4,10,34,.84)_12%,transparent_24%)]"
        />
        <div
          ref={labels}
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 [direction:ltr] [&>span]:absolute [&>span]:top-0 [&>span]:left-0 [&>span]:border-b-[1.5px] [&>span]:border-brand-400 [&>span]:pb-1 [&>span]:text-sm [&>span]:font-semibold [&>span]:whitespace-nowrap [&>span]:opacity-0 [&>span]:transition-opacity [&>span]:[direction:rtl] [&>span]:[text-shadow:0_0_8px_#000,0_0_3px_#000] [&>span]:after:absolute [&>span]:after:left-1/2 [&>span]:after:top-full [&>span]:after:h-(--h) [&>span]:after:w-[1.5px] [&>span]:after:bg-brand-400 [&>span]:after:content-['']"
        />
      </div>

      {/* The voltage and the stops. It stays in view beside the texts, and takes no room in the page. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 bottom-0 z-20">
        <nav aria-label="תחנות לאורך הקו" className="sticky top-16 flex h-[calc(100svh-4rem)] flex-col items-end px-3 pt-2 md:justify-center md:px-8 md:pt-0 xl:px-12">
          <div ref={strip} aria-hidden className="absolute inset-x-0 top-0 h-23 bg-[#040a22] opacity-0 transition-opacity data-solid:pointer-events-auto data-solid:opacity-100 md:hidden" />
          <div className="relative w-full md:w-44">
            <p aria-hidden dir="ltr" className="text-left text-4xl leading-none font-light tabular-nums [text-shadow:0_0_12px_#040a22] md:text-6xl">
              <span ref={number}>400</span>
              <span ref={unit} className="ms-1.5 text-base font-semibold text-brand-300 md:text-xl">
                kV
              </span>
            </p>
            <ol
              ref={line}
              dir="ltr"
              className="pointer-events-auto relative flex justify-start max-md:-ms-2 md:mt-3 md:block md:before:absolute md:before:left-[7px] md:before:top-[22px] md:before:bottom-[22px] md:before:w-0.5 md:before:bg-[#33508f] md:after:absolute md:after:left-[7px] md:after:top-[22px] md:after:h-[calc((100%-44px)*var(--done,0))] md:after:w-0.5 md:after:bg-brand-400"
            >
              {stops.map((s, i) => (
                <li key={s.key} className="relative z-10">
                  <a
                    href={`#stop-${s.key}`}
                    aria-label={`${s.name}, ${voltsSpoken(s.volts)}`}
                    aria-current={i === 0 ? "true" : undefined}
                    onClick={(e) => {
                      e.preventDefault();
                      const to = document.getElementById(`stop-${s.key}`);
                      to?.scrollIntoView({ behavior: isMoving() ? "smooth" : "auto" });
                      // the keyboard and the screen reader go along, and the address can be shared
                      to?.focus({ preventScroll: true });
                      history.replaceState(history.state, "", `#stop-${s.key}`);
                    }}
                    className="group flex min-h-11 items-center gap-3.5 text-[15px] text-[#c5d6f2] hover:text-white max-md:w-7 max-md:justify-center aria-[current]:font-semibold aria-[current]:text-white"
                  >
                    <span className="size-3 shrink-0 rounded-full bg-[#0a1740] ring-2 ring-[#7390cf] ring-inset group-aria-[current]:bg-spark-400 group-aria-[current]:ring-spark-400 md:size-4" />
                    <span className="max-md:hidden">{s.name}</span>
                  </a>
                </li>
              ))}
            </ol>
          </div>
          <MotionButton className="pointer-events-auto absolute start-3 top-3 md:start-auto md:end-8 md:top-auto md:bottom-6 xl:end-12" />
        </nav>
      </div>
      {tools}

      <ol className="relative z-10 -mt-[calc(100lvh-4rem)]">
        {stops.map((s) => (
          <li key={s.key} id={`stop-${s.key}`} data-stop tabIndex={-1} className="scroll-mt-16 outline-none after:block after:h-[20svh] after:content-[''] last:after:hidden last:min-h-[calc(100lvh-4rem)]">
            <div className="pointer-events-none sticky top-16 flex min-h-[calc(100svh-4rem)] items-end px-4 pt-28 pb-22 md:items-center md:px-8 md:py-10 xl:px-12">
              <div data-panel className={cn("pointer-events-auto w-full", s.key === "hero" ? "md:w-[26rem] lg:w-[34rem]" : s.key === "lv" ? "max-md:-mx-4 max-md:w-screen max-md:bg-[#040a22]/85 max-md:px-4 max-md:pt-3 md:w-[27rem]" : "md:w-[22rem] lg:w-[26rem]")}>
                {s.panel}
                {s.key === "lv" && (
                  <div className="mt-4">
                    <FlowEngineWidget compact onChange={onNetwork} />
                  </div>
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Puts the equipment's names above it, out of the way of each other, of the texts and of the stops. */
function place(box: HTMLElement, names: NonNullable<Stop["l"]>, project: (x: number, y: number, z: number) => [number, number, boolean], stage: HTMLElement, on: boolean) {
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  const small = w < 768;
  const [left, right, top, bottom] = small ? [8, w - 8, 100, h * 0.5] : [230, w - 520, 40, h - 30];
  const put: { x: number; y: number; w: number; up: number; ground: number }[] = [];
  [...box.children].forEach((child, i) => {
    const e = child as HTMLElement;
    const [, px, py, pz] = names[i]!;
    const [x, y, front] = project(px, py, pz);
    const wide = e.offsetWidth;
    let up = 30;
    for (const q of put) if (Math.abs(q.x - x) < (q.w + wide) / 2 + 10 && Math.abs(q.y - (y - up)) < 30) up = q.up + 32 + (y - q.ground);
    const fits = on && front && x - wide / 2 > left && x + wide / 2 < right && y - up > top && y < bottom;
    e.style.opacity = fits ? "1" : "0";
    e.style.setProperty("--h", `${Math.max(8, up - 4)}px`);
    e.style.transform = `translate(${x - wide / 2}px,${y - up - 28}px)`;
    if (fits) put.push({ x, y: y - up, w: wide, up, ground: y });
  });
}
