"use client";

import { useId, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { cn } from "@electricademy/ui";
import { EDIT_ONLY, REASONS, type Reason } from "@/lib/community/labels";
import type { MessageEditorProps } from "./MessageEditor";
import { field } from "./styles";

/** The editor is a large piece of code, so the page is read before it arrives; the box keeps its place. */
export const Editor = dynamic<MessageEditorProps>(() => import("./MessageEditor").then((m) => m.MessageEditor), {
  ssr: false,
  loading: () => <div role="status" className="h-48 rounded-2xl border border-control bg-white p-4 text-slate-600 dark:border-control-dark dark:bg-slate-950 dark:text-slate-400">העורך נטען…</div>,
});

export function ErrorLine({ error }: { error: { error: string; reason?: string } | null }) {
  if (!error) return null;
  return (
    <p role="alert" className="text-sm font-semibold text-rose-700 dark:text-rose-300">
      {error.error}{" "}
      {error.reason === "signed-out" && (
        <a href="/login" target="_blank" rel="noopener" className="underline">
          התחברות בלשונית חדשה
        </a>
      )}
    </p>
  );
}

/** Radio buttons that look like chips. */
export function Chips<K extends string>({ legend, options, value, onChange }: { legend: string; options: Record<K, string> | [K, string][]; value: K | null; onChange: (v: K) => void }) {
  const name = useId();
  const list = Array.isArray(options) ? options : (Object.entries(options) as [K, string][]);
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-bold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {list.map(([key, label]) => (
          <label
            key={key}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-white px-3 text-sm font-semibold ring-1 ring-control has-checked:bg-slate-900 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-600 md:min-h-9 dark:bg-slate-950 dark:ring-control-dark dark:has-checked:bg-slate-100 dark:has-checked:text-slate-900"
          >
            <input type="radio" name={name} className="sr-only" checked={value === key} onChange={() => onChange(key)} />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export interface Why {
  reason: Reason | null;
  note: string;
}
export const noWhy: Why = { reason: null, note: "" };
/** What the server gets, once a reason was chosen. */
export const chosen = (w: Why) => ({ reason: w.reason!, note: w.note });

/** Why a manager acts: a category that everyone will see, and words that only the author will. */
export function WhyFields({ value, onChange, forEdit = false, who = "כולם יראו אותה" }: { value: Why; onChange: (w: Why) => void; forEdit?: boolean; who?: string }) {
  const options = (Object.entries(REASONS) as [Reason, string][]).filter(([r]) => forEdit || !EDIT_ONLY.includes(r));
  return (
    <div className="space-y-3">
      <Chips legend={`סיבה (${who})`} options={options} value={value.reason} onChange={(reason) => onChange({ ...value, reason })} />
      <label className="block text-sm">
        <span className="mb-1 block font-bold">הסבר לכותב {value.reason === "other" ? "(חובה, רק הכותב יראה)" : "(לא חובה, רק הכותב יראה)"}</span>
        <textarea rows={2} maxLength={1000} value={value.note} onChange={(e) => onChange({ ...value, note: e.target.value })} className={cn(field, "h-auto! w-full py-2")} />
      </label>
    </div>
  );
}

/** A panel that opens in the message itself, under the buttons. */
export function Panel({ title, manage = false, children }: { title: string; manage?: boolean; children: ReactNode }) {
  return (
    <div role="group" aria-label={title} className={cn("mt-2 space-y-3 rounded-xl p-4", manage ? "bg-violet-50 ring-1 ring-violet-200 dark:bg-violet-950/60 dark:ring-violet-800" : "bg-slate-50 ring-1 ring-slate-200 dark:bg-slate-800/60 dark:ring-slate-700")}>
      <p className="font-bold">{title}</p>
      {children}
    </div>
  );
}

/** How the member will be called here. Shown until they have chosen. */
export function NameField({ value, onChange, error, onEnter }: { value: string; onChange: (v: string) => void; error?: string; /** Instead of sending the message around it. */ onEnter?: () => void }) {
  const id = useId();
  return (
    <div className="space-y-1 text-sm">
      <label htmlFor={id} className="block font-bold">
        איך יקראו לך בקהילה?
      </label>
      <input
        id={id}
        value={value}
        maxLength={30}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || !onEnter) return;
          e.preventDefault();
          onEnter();
        }}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-help`}
        className={cn(field, "w-full max-w-xs")}
      />
      <p id={`${id}-help`} className={error ? "font-semibold text-rose-700 dark:text-rose-300" : "text-slate-600 dark:text-slate-400"}>
        {error ?? "השם גלוי לכולם. אפשר כינוי, ולא חייבים שם מלא."}
      </p>
    </div>
  );
}

/** Opens a small form in place; closed by its own buttons. */
export function useToggle<K extends string>() {
  const [open, setOpen] = useState<K | null>(null);
  return { open, close: () => setOpen(null), toggle: (k: K) => setOpen(open === k ? null : k) };
}
