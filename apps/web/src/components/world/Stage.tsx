"use client";

import { useEffect, useRef, useSyncExternalStore, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import { cn } from "@electricademy/ui";
import { claim, onLive, redraw } from "@/lib/world/engine";
import { MotionButton } from "./MotionButton";

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/**
 * Turning a model by dragging or with the arrow keys. Give `handlers` to the element, and read `angle.current` in the
 * scene's frame.
 */
export function useTurn() {
  const angle = useRef({ yaw: 0, pitch: 0 });
  const from = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);
  const turn = (yaw: number, pitch: number) => {
    angle.current = { yaw: clamp(yaw, -0.9, 0.9), pitch: clamp(pitch, -0.15, 0.5) };
    redraw();
  };
  const handlers = {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if ((e.target as HTMLElement).closest("button, a")) return;
      from.current = { x: e.clientX, y: e.clientY, ...angle.current };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const f = from.current;
      // a finger that moves up or down scrolls the page
      if (f) turn(f.yaw - (e.clientX - f.x) * 0.005, e.pointerType === "mouse" ? f.pitch + (e.clientY - f.y) * 0.003 : f.pitch);
    },
    onPointerUp: () => void (from.current = null),
    onPointerCancel: () => void (from.current = null),
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      if (e.target !== e.currentTarget) return;
      const { yaw, pitch } = angle.current;
      const step = { ArrowLeft: [0.12, 0], ArrowRight: [-0.12, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08] }[e.key];
      if (!step) return;
      e.preventDefault();
      turn(yaw + step[0]!, pitch + step[1]!);
    },
  };
  return { angle, handlers, reset: () => turn(0, 0) };
}

/** Whether this stage shows the 3D now, and not its picture, which can't be turned. */
export const useLive = (host: RefObject<HTMLElement | null>) => useSyncExternalStore(onLive, () => host.current?.dataset.live !== undefined, () => false);

/** The attributes of an element that useTurn turns. */
export const turnable = (name: string) => ({
  role: "group" as const,
  tabIndex: 0,
  "aria-label": `${name}, מודל בתלת־ממד. חיצי המקלדת מסובבים אותו`,
});

/** One camera stop of the 3D world (give it `key={stop}` where the stop changes), over its picture: the picture is all there is until the 3D arrives, and for a device that can't show it. */
export function Stage({
  stop,
  name,
  priority = false,
  shift = 0,
  className,
}: {
  stop: string;
  /** What is seen. Left out for a stage that only decorates: it can't be turned then. */
  name?: string;
  priority?: boolean;
  /** Moves the subject sideways, as a part of the frame, to leave room for text beside it (from md up). */
  shift?: number;
  className?: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const { angle, handlers, reset } = useTurn();
  const turns = useLive(host) && name;

  useEffect(() => {
    return claim(host.current!, {
      frame: (world, { t, w, moving }) => {
        const view = world.STOPS[stop]!;
        world.stop(stop);
        world.orbit(view, angle.current.yaw + (moving ? Math.sin(t * 0.25) * 0.05 : 0), angle.current.pitch);
        world.shift(w < 700 ? 0 : shift, 0);
      },
    });
  }, [stop, shift, angle]);

  return (
    <div
      ref={host}
      {...(turns ? { ...turnable(turns), ...handlers, onDoubleClick: reset } : {})}
      className={cn("on-dark relative overflow-hidden bg-[#0d1a4a]", turns && "cursor-grab touch-pan-y active:cursor-grabbing", className)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP, served as it is */}
      <img src={`/images/world/${stop}.webp`} alt="" fetchPriority={priority ? "high" : undefined} loading={priority ? undefined : "lazy"} className="absolute inset-0 size-full object-cover" draggable={false} />
      <MotionButton className="absolute end-3 bottom-3 z-10" />
    </div>
  );
}
