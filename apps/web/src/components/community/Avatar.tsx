import { Zap } from "lucide-react";
import { cn } from "@electricademy/ui";

const COLOURS = [
  "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
  "bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-200",
  "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  "bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-200",
  "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200",
  "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200",
];

/** Initials on a colour that stays with the person. The name is always written beside it, so it is hidden from readers. */
export function Avatar({ person, className }: { person: { id: string; name: string; manager?: boolean; picture?: string | null }; className?: string }) {
  if (person.picture)
    // eslint-disable-next-line @next/next/no-img-element -- small already, and it must go when its owner removes it
    return <img src={person.picture} alt="" className={cn("size-10 shrink-0 rounded-full bg-slate-100 object-cover dark:bg-slate-800", className)} />;
  const colour = [...person.id].reduce((sum, c) => sum + c.charCodeAt(0), 0) % COLOURS.length;
  const initials = person.name.split(" ").filter(Boolean).slice(0, 2).map((w) => [...w][0]).join("");
  return (
    <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-full text-sm font-bold uppercase select-none", person.manager ? "bg-[#0d1a4a] text-spark-400" : COLOURS[colour], className)}>
      {person.manager ? <Zap className="size-5" /> : initials}
    </span>
  );
}

export function ManagerBadge({ onDark = false }: { onDark?: boolean }) {
  return <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold tracking-normal", onDark ? "bg-spark-400 text-slate-950" : "bg-[#0d1a4a] text-white dark:bg-brand-200 dark:text-slate-950")}>מנהל האתר</span>;
}
