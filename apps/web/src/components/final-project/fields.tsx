"use client";

import { useId, type ReactNode } from "react";
import { cn } from "@electricademy/ui";

export { toNumber } from "@/lib/projectDraft";

/** Keeps a run left to right where markup is impossible, such as inside an <option>. */
export const isolate = (s: string) => `\u2066${s}\u2069`;

/** A number with its unit, a symbol or a formula: always left-to-right, never broken across lines. */
export const Ltr = ({ children, className }: { children: ReactNode; className?: string }) => (
  <bdi dir="ltr" className={cn("whitespace-nowrap tabular-nums", className)}>
    {children}
  </bdi>
);

export function Figure({ label, value }: { label: ReactNode; value: string }) {
  return (
    <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
      <dt className="text-xs text-slate-600 dark:text-slate-400">{label}</dt>
      <dd>
        <Ltr className="font-mono text-base font-bold">{value}</Ltr>
      </dd>
    </div>
  );
}

const controlClass =
  "min-h-11 w-full rounded-xl px-3 text-base outline-hidden focus:ring-2 focus:ring-brand-600 dark:focus:ring-brand-300";
const idleClass = "bg-white ring-1 ring-control dark:bg-slate-950 dark:ring-control-dark";
const errorClass = "bg-rose-50 ring-2 ring-rose-700 dark:bg-rose-950/40 dark:ring-rose-400";

export function TextField({
  label,
  value,
  onChange,
  error,
  hint,
  numeric = true,
  signed,
  className,
  autoFocus,
  disabled,
  onBlur,
  placeholder,
  readOnly,
  onEnter,
}: {
  label: ReactNode;
  value: string;
  onChange: (v: string) => void;
  /** Called when the learner leaves the field; forms use it to show that field's error without waiting for a save. */
  onBlur?: () => void;
  placeholder?: string;
  /** The value comes from elsewhere: it can be read and focused, not typed over. */
  readOnly?: boolean;
  /** Enter runs this instead of submitting the form around the field. */
  onEnter?: () => void;
  error?: string;
  hint?: ReactNode;
  numeric?: boolean;
  /** The number may be negative; the decimal keypad of a phone has no minus sign. */
  signed?: boolean;
  className?: string;
  autoFocus?: boolean;
  disabled?: boolean;
}) {
  const id = useId();
  const describedBy = error ? `${id}-e` : hint ? `${id}-h` : undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">
        {label}
      </label>
      <input
        id={id}
        type="text"
        inputMode={numeric && !signed ? "decimal" : undefined}
        dir={numeric ? "ltr" : undefined}
        value={value}
        disabled={disabled}
        readOnly={readOnly}
        enterKeyHint={onEnter ? "done" : undefined}
        onKeyDown={
          onEnter &&
          ((e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            onEnter();
          })
        }
        data-autofocus={autoFocus ? "" : undefined}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        placeholder={placeholder}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(controlClass, numeric && "font-mono", error ? errorClass : idleClass, disabled && "opacity-60", readOnly && "bg-slate-100 dark:bg-slate-800")}
      />
      {error ? (
        <p id={`${id}-e`} className="mt-1 text-xs font-bold text-rose-800 dark:text-rose-200">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-h`} className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

/** Value of the placeholder option; "" can be a real choice. */
const NOTHING = "__none";

/**
 * A select. With `value` null nothing is chosen yet: the field shows `placeholder` and the learner has to
 * pick, so no option is ever chosen for them.
 */
export function SelectField<T extends string | number>({
  label,
  value,
  options,
  onChange,
  onClear,
  hint,
  className,
  placeholder = "בחרו…",
  disabled,
  error,
}: {
  label: ReactNode;
  value: T | null;
  options: readonly { value: T; label: string }[];
  onChange: (v: T) => void;
  /** Lets the learner take a choice back. */
  onClear?: () => void;
  hint?: ReactNode;
  className?: string;
  placeholder?: string;
  disabled?: boolean;
  error?: string;
}) {
  const id = useId();
  const describedBy = error ? `${id}-e` : hint ? `${id}-h` : undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">
        {label}
      </label>
      <select
        id={id}
        value={value === null ? NOTHING : String(value)}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        onChange={(e) => {
          const hit = options.find((o) => String(o.value) === e.target.value);
          if (hit) onChange(hit.value);
          else onClear?.();
        }}
        className={cn(controlClass, error ? errorClass : idleClass, value === null && "text-slate-600 dark:text-slate-400", disabled && "opacity-60")}
      >
        {value === null && (
          <option value={NOTHING} disabled>
            {placeholder}
          </option>
        )}
        {value !== null && onClear && <option value={NOTHING}>ללא בחירה</option>}
        {options.map((o) => (
          <option key={String(o.value)} value={String(o.value)}>
            {o.label}
          </option>
        ))}
      </select>
      {error ? (
        <p id={`${id}-e`} className="mt-1 text-xs font-bold text-rose-800 dark:text-rose-200">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-h`} className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
