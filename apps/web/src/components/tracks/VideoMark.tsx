import { CirclePlay } from "lucide-react";
import { cn } from "@electricademy/ui";

/** Says that a track is a video course. Dark in both themes, so it reads on any picture. */
export function VideoMark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1 text-xs font-bold text-white ring-1 ring-white/30", className)}>
      <CirclePlay className="size-4 text-spark-300" aria-hidden />
      קורס וידאו
    </span>
  );
}
