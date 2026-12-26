import { cn } from "@electricademy/ui";
import { fullDate, relativeDate } from "@/lib/community/labels";

/** A date that keeps to itself: next to a Latin name, its digits would otherwise jump to the other side of the name. */
export function When({ date, className }: { date: Date; className?: string }) {
  return (
    <time dateTime={date.toISOString()} title={fullDate(date)} className={cn("[unicode-bidi:isolate]", className)}>
      {relativeDate(date)}
    </time>
  );
}
