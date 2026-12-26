"use client";

import { useState, type ComponentProps, type ReactNode } from "react";
import { cn } from "@electricademy/ui";
import type { Result } from "@/lib/edits/actions";
import { manageButton, manageButtonClass } from "./styles";

export { iconButtonClass, manageButtonClass, manageField } from "./styles";

export function ManageButton({ look = "outline", className, ...props }: ComponentProps<"button"> & { look?: keyof typeof manageButton }) {
  return <button type="button" className={manageButtonClass(look, className)} {...props} />;
}

export interface Message {
  text: string;
  error?: boolean;
  /** A second action beside the message, e.g. undo. */
  action?: ReactNode;
}

export function StatusLine({ message, className }: { message: Message | null; className?: string }) {
  return (
    <p role={message?.error ? "alert" : "status"} className={cn("flex flex-wrap items-center gap-x-3 text-sm font-semibold", message?.error && "text-rose-700 dark:text-rose-300", className)}>
      {message?.text}
      {message?.action}
    </p>
  );
}

/** Calls an action of the site. A lost connection is an answer like any other, so nothing the owner typed is lost. */
export async function call<T extends object>(run: () => Promise<Result<T>>): Promise<Result<T>> {
  try {
    return await run();
  } catch {
    return { ok: false, error: "אין חיבור לאתר. אפשר לנסות שוב, ומה שהוקלד נשאר כאן." };
  }
}

/** One action at a time, with its message. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  async function act<T extends object>(run: () => Promise<Result<T>>, done: string | ((r: { ok: true } & T) => Message | null)): Promise<({ ok: true } & T) | null> {
    setBusy(true);
    setMessage(null);
    const r = await call(run);
    setBusy(false);
    if (!r.ok) {
      setMessage({
        text: r.error,
        error: true,
        action:
          r.reason === "signed-out" ? (
            <a href="/login" target="_blank" rel="noopener" className="underline">
              התחברות בלשונית חדשה
            </a>
          ) : undefined,
      });
      return null;
    }
    setMessage(typeof done === "string" ? { text: done } : done(r));
    return r;
  }
  return { busy, message, setMessage, act };
}
