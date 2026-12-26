"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface Failure {
  ok: false;
  error: string;
  reason?: string;
}
/** One action at a time, with its error. After a success the page is read again. A lost connection is an error like any other. */
export function useAct() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Failure | null>(null);
  async function act<R extends { ok: boolean }>(run: () => Promise<R>, refresh = true): Promise<Extract<R, { ok: true }> | null> {
    if (busy) return null;
    setBusy(true);
    setError(null);
    const r: R | Failure = await run().catch((): Failure => ({ ok: false, error: "אין חיבור לאתר. הטקסט נשאר כאן, ואפשר לנסות שוב." }));
    setBusy(false);
    if (!r.ok) {
      setError(r as Failure);
      return null;
    }
    if (refresh) router.refresh();
    return r as Extract<R, { ok: true }>;
  }
  return { busy, error, setError, act };
}
