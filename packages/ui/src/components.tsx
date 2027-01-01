import type { ComponentProps, ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "./cn";

type ButtonVariant = "primary" | "secondary" | "ghost" | "spark";

/** Focus ring: width here, colour from the global :focus-visible rule in the app (brand in light/dark, spark on .on-dark). */
const buttonBase =
  "inline-flex items-center justify-center gap-2 plate px-5 py-2.5 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50 disabled:pointer-events-none";

const buttonVariants: Record<ButtonVariant, string> = {
  primary: "[--plate:var(--color-brand-600)] text-white hover:[--plate:var(--color-brand-700)]",
  secondary:
    "[--plate:var(--color-brand-100)] text-brand-950 hover:[--plate:var(--color-brand-200)] dark:[--plate:var(--color-slate-700)] dark:text-white dark:hover:[--plate:var(--color-slate-600)]",
  ghost: "text-slate-700 hover:[--plate:var(--color-slate-200)] dark:text-slate-200 dark:hover:[--plate:var(--color-slate-800)]",
  /** The amber "spark" CTA: always dark text (white on amber is unreadable). */
  spark: "[--plate:var(--color-spark-400)] font-extrabold text-slate-950 hover:[--plate:var(--color-spark-300)]",
};

export function buttonClass(variant: ButtonVariant = "primary", className?: string): string {
  return cn(buttonBase, buttonVariants[variant], className);
}

export function Button({
  variant = "primary",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: ButtonVariant }) {
  return <button className={buttonClass(variant, className)} {...props} />;
}

export function Card({ className, ...props }: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      className={cn(
        "rounded-(--radius-card) bg-white p-5 shadow-plate dark:bg-slate-900",
        className,
      )}
      {...props}
    />
  );
}

type BadgeTone = "neutral" | "brand" | "pro" | "success";

const badgeTones: Record<BadgeTone, string> = {
  neutral: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  brand: "bg-brand-100 text-brand-800 dark:bg-brand-950 dark:text-brand-200",
  pro: "bg-spark-300 text-slate-950",
  success: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
};

export function Badge({ tone = "neutral", children }: { tone?: BadgeTone; children: ReactNode }) {
  return (
    <span className={cn("inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold", badgeTones[tone])}>
      {children}
    </span>
  );
}

type CalloutType = "tip" | "note" | "warning";

const calloutStyles: Record<CalloutType, { icon: string; className: string }> = {
  tip: { icon: "💡", className: "bg-brand-50 dark:bg-brand-950/50" },
  note: { icon: "📝", className: "bg-slate-100 dark:bg-slate-900" },
  warning: { icon: "⚠️", className: "bg-amber-50 dark:bg-amber-950/40" },
};

const calloutLabels: Record<CalloutType, string> = { tip: "טיפ", note: "הערה", warning: "אזהרה" };

export function Callout({ type = "note", children }: { type?: CalloutType; children: ReactNode }) {
  const style = calloutStyles[type];
  return (
    <div role="note" aria-label={calloutLabels[type]} className={cn("my-6 flex gap-3 rounded-xl p-4 [&>div>p]:my-0", style.className)}>
      <span aria-hidden className="text-xl leading-7">
        {style.icon}
      </span>
      <div>{children}</div>
    </div>
  );
}

/** A section title; `level={1}` when it is the page's main heading. */
export function SectionHeading({ title, subtitle, action, level = 2 }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode; level?: 1 | 2 }) {
  const Heading = level === 1 ? "h1" : "h2";
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <Heading className="text-2xl font-bold tracking-tight">{title}</Heading>
        {subtitle && <p className="mt-1 text-slate-600 dark:text-slate-400">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
