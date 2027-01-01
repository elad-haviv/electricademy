"use client";

import { Pause, Play } from "lucide-react";
import { cn } from "@electricademy/ui";
import { setMoving, useMoving } from "@/lib/world/motion";

/** Stops and starts everything that moves by itself on the page (WCAG 2.2.2). Every stage carries one. */
export function MotionButton({ className }: { className?: string }) {
  const moving = useMoving();
  const Icon = moving ? Pause : Play;
  const label = moving ? "לעצור את התנועה" : "להפעיל את התנועה";
  return (
    <button
      type="button"
      onClick={() => setMoving(!moving)}
      aria-label={label}
      title={label}
      className={cn("grid size-11 place-items-center rounded-full border border-white/40 bg-[#0d1a4a]/80 text-white hover:bg-[#16277a]", className)}
    >
      <Icon className="size-4.5" aria-hidden />
    </button>
  );
}
