import { isMoving, onMoving } from "./motion";
import { normalPlant, type Plant } from "./plant";
import type { World } from "./world";

/**
 * One 3D world for the whole site. Building it is the expensive part, so there is one, with one canvas that moves to the
 * stage in view; the other stages show their picture. Pages use <Stage>, <Journey> and <Facility>, never this directly.
 * It is not built at all when the device asks to save data, has little memory or no WebGL 2, or when nothing is in view.
 */
export interface Scene {
  /** What the facility's equipment shows; the normal state when left out. The same object until something changes. */
  plant?: () => Plant;
  /** Places the camera. Called only when something may have changed. `t` and `dt` are in seconds. */
  frame: (world: World, at: { t: number; dt: number; w: number; h: number; moving: boolean }) => void;
  /** After the picture is drawn: labels that follow the equipment. */
  drawn?: (world: World) => void;
  /** The 3D is gone again: back to the picture, and labels away. */
  gone?: () => void;
}

interface Claim {
  host: HTMLElement;
  scene: Scene;
  /** The part of the screen's height that it fills; 0 when it is out of view. */
  seen: number;
}

const claims = new Set<Claim>();
let world: World | null = null;
let canvas: HTMLCanvasElement | null = null;
let active: Claim | null = null;
let loading = false;
/** Set for good once the device showed that it can't. */
let failed = false;
let lost = 0;
let dirty = true;
let raf = 0;
let last = 0;
let clock = 3;
let size = "";
let plant: Plant | null = null;
let giveUp: ReturnType<typeof setTimeout> | undefined;
// frame time, and how much was already given up for it
let slow = 0;
let frames = 0;
let level = 0;

/** A visitor who moves on to pages without a stage gets the memory back. */
function expire() {
  clearTimeout(giveUp);
  giveUp = setTimeout(() => {
    if (claims.size === 0) drop();
  }, 45_000);
}

const liveListeners = new Set<() => void>();
const setLive = (host: HTMLElement, on: boolean) => {
  if (on === (host.dataset.live !== undefined)) return;
  if (on) host.dataset.live = "";
  else delete host.dataset.live;
  for (const l of liveListeners) l();
};
/** Calls back when a stage changes between its picture and the 3D; `host.dataset.live` says which it is. */
export function onLive(listener: () => void): () => void {
  liveListeners.add(listener);
  return () => void liveListeners.delete(listener);
}

const phone = () => window.innerWidth < 768;

function suits(): boolean {
  const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  return !nav.connection?.saveData && (nav.deviceMemory ?? 8) > 2;
}

/** Draws again although nothing moves: the scene's state changed. */
export function redraw() {
  dirty = true;
}

/** Gives a stage its turn with the world. Returns what gives it back. */
export function claim(host: HTMLElement, scene: Scene): () => void {
  const mine: Claim = { host, scene, seen: 0 };
  claims.add(mine);
  clearTimeout(giveUp);
  const seen = new IntersectionObserver(
    (entries) => {
      const entry = entries.at(-1);
      mine.seen = entry?.isIntersecting ? entry.intersectionRect.height / window.innerHeight : 0;
      choose();
    },
    { threshold: [0, 0.01, 0.25, 0.5, 0.75, 1] },
  );
  seen.observe(host);
  return () => {
    seen.disconnect();
    claims.delete(mine);
    if (active === mine) {
      active = null;
      canvas?.remove();
      setLive(host, false);
    }
    choose();
    if (claims.size === 0) expire();
  };
}

function choose() {
  // the one that has it keeps it, unless another is clearly more in view
  let best = active && active.seen > 0 ? active : null;
  for (const c of claims) if (c.seen > (best ? best.seen + 0.1 : 0)) best = c;
  if (!best) return stop();
  if (best !== active) {
    if (active) setLive(active.host, false);
    active = best;
    size = "";
    plant = null;
  }
  if (world) show();
  else void load();
}

function show() {
  if (!active || !canvas) return;
  if (canvas.parentElement !== active.host) active.host.append(canvas);
  dirty = true;
  if (!raf) {
    last = 0;
    raf = requestAnimationFrame(tick);
  }
}

function stop() {
  cancelAnimationFrame(raf);
  raf = 0;
}

const idle = () =>
  new Promise<void>((done) => {
    const wait = () => ("requestIdleCallback" in window ? window.requestIdleCallback(() => done(), { timeout: 2500 }) : setTimeout(done, 300));
    if (document.readyState === "complete") wait();
    else window.addEventListener("load", wait, { once: true });
  });

async function load() {
  if (loading || failed) return;
  if (!suits()) {
    failed = true;
    return;
  }
  loading = true;
  try {
    // after the page itself: its text and picture come first
    await idle();
    if (!active) return;
    const { createWorld } = await import("./world");
    if (!active) return;
    const c = document.createElement("canvas");
    c.setAttribute("aria-hidden", "true");
    c.className = "absolute inset-0 size-full!";
    c.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      if (canvas !== c) return;
      drop();
      // the browser takes the context back now and then; one that is lost again and again is left alone
      if (++lost > 1) failed = true;
      else setTimeout(choose, 2000);
    });
    canvas = c;
    const built = await createWorld(c, { still: !isMoving(), dpr: Math.min(window.devicePixelRatio, phone() ? 1.25 : 1.5), samples: phone() ? 2 : 4 });
    // the graphics were taken away while it was built
    if (canvas !== c) return built.dispose();
    // the movement may have been switched off, and the stage left, in the meantime
    built.still(!isMoving());
    world = built;
    level = frames = slow = 0;
    choose();
    if (!claims.size) expire();
  } catch (error) {
    console.warn("[world] shown as pictures:", error);
    // no WebGL, or the file did not arrive: the pictures stay
    failed = true;
    world = null;
    canvas = null;
  } finally {
    loading = false;
    if (!world && !failed && [...claims].some((c) => c.seen > 0)) setTimeout(choose, 1000);
  }
}

function drop() {
  stop();
  const w = world;
  world = null;
  canvas?.remove();
  canvas = null;
  plant = null;
  size = "";
  for (const c of claims) {
    if (c.host.dataset.live === undefined) continue;
    setLive(c.host, false);
    c.scene.gone?.();
  }
  w?.dispose();
}

function tick(now: number) {
  raf = requestAnimationFrame(tick);
  if (!world || !active || document.hidden || now - last < 12) return;
  const moving = isMoving();
  if (!moving && !dirty) {
    last = now;
    return;
  }
  const { host, scene } = active;
  const w = host.clientWidth;
  const h = host.clientHeight;
  if (!w || !h) return;
  const gap = last ? now - last : 16;
  const dt = Math.min(0.1, gap / 1000);
  last = now;
  dirty = false;
  if (moving) clock += dt;
  if (size !== `${w}x${h}`) {
    size = `${w}x${h}`;
    world.size(w, h);
  }
  const next = scene.plant ? scene.plant() : (plant ?? normalPlant());
  if (next !== plant) world.sys((plant = next));
  scene.frame(world, { t: clock, dt, w, h, moving });
  world.render(clock);
  scene.drawn?.(world);
  setLive(host, true);
  if (moving) watchSpeed(gap);
}

/** Gives up sharpness, then the glow, and in the end the 3D itself, on a device that can't keep up. */
function watchSpeed(gap: number) {
  // a phone that saves its battery draws 30 times a second whatever the work is, so that is not slow
  if (++frames < 20 || gap > 400) return;
  slow = slow ? slow * 0.94 + gap * 0.06 : gap;
  if (frames % 50 || slow < 42 || !world) return;
  const tooSlow = slow > 90;
  level++;
  slow = 0;
  size = "";
  if (level === 1) world.quality(1);
  else if (level === 2) world.quality(0.7);
  else if (level === 3) world.useBloom = false;
  else if (tooSlow) {
    failed = true;
    drop();
  }
}

if (typeof window !== "undefined") {
  onMoving(() => {
    world?.still(!isMoving());
    dirty = true;
  });
  window.addEventListener("resize", () => (dirty = true));
  // the control room's wall is drawn with the site's font
  void document.fonts?.ready.then(() => {
    plant = null;
    dirty = true;
  });
}
