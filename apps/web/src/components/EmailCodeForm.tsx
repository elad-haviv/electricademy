"use client";

import { useActionState, useEffect, useState } from "react";
import { Button } from "@electricademy/ui";
import { emailCodeLogin } from "@/lib/actions";

const inputClass =
  "w-full rounded-xl bg-white px-3 py-3 ring-1 ring-control outline-none focus:ring-2 focus:ring-brand-600 dark:bg-slate-950 dark:ring-control-dark dark:focus:ring-brand-300";
const linkClass = "min-h-11 px-1 text-sm font-semibold text-brand-700 underline underline-offset-4 disabled:text-slate-600 disabled:no-underline dark:text-brand-300 dark:disabled:text-slate-400";
const RESEND_SECONDS = 30;

/** Sign-in or sign-up with a code sent by email. `waiting`: the address a code was already sent to, after a reload of the page. */
export function EmailCodeForm({ callbackUrl, waiting }: { callbackUrl: string; waiting: string | null }) {
  const [state, action, pending] = useActionState(emailCodeLogin, { email: waiting });
  const wait = useCountdown(state.sent);
  const error = state.error && (
    <p id="email-code-error" role="alert" className="text-sm font-semibold text-rose-800 dark:text-rose-200">
      {state.error}
    </p>
  );
  const described = state.error ? "email-code-error" : undefined;

  if (!state.email) {
    return (
      <form key="email" action={action} className="space-y-3">
        <input type="hidden" name="intent" value="email" />
        <label htmlFor="login-email" className="block font-semibold">
          אימייל
        </label>
        <input id="login-email" type="email" name="email" required autoComplete="email" placeholder="name@example.com" dir="ltr" className={inputClass} aria-describedby={described} />
        {error}
        <Button disabled={pending} className="min-h-12 w-full text-base">
          {pending ? "שולח…" : "שליחת קוד לאימייל"}
        </Button>
        <p className="text-sm text-slate-600 dark:text-slate-400">בלי סיסמה: שולחים לכם קוד בן שש ספרות. אם עוד אין לכם חשבון, הוא ייפתח בכניסה הראשונה.</p>
      </form>
    );
  }
  return (
    <div className="space-y-3">
      <form key="code" action={action} className="space-y-3">
        <input type="hidden" name="intent" value="code" />
        <input type="hidden" name="callbackUrl" value={callbackUrl} />
        <p role="status">
          שלחנו קוד לכתובת <bdi className="font-semibold break-all">{state.email}</bdi>. לא הגיע? בדקו גם בתיקיית הספאם.
        </p>
        <label htmlFor="login-code" className="block font-semibold">
          הקוד מהאימייל
        </label>
        <input
          id="login-code"
          name="code"
          required
          autoFocus
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\s*(\d\s*){6}"
          title="שש ספרות"
          dir="ltr"
          className={`${inputClass} text-center text-2xl font-bold tracking-[0.4em]`}
          aria-describedby={described}
        />
        {error}
        <Button disabled={pending} className="min-h-12 w-full text-base">
          {pending ? "בודק…" : "כניסה"}
        </Button>
      </form>
      <div className="flex flex-wrap justify-between gap-x-4">
        <form action={action}>
          <input type="hidden" name="intent" value="email" />
          <input type="hidden" name="email" value={state.email} />
          <button className={linkClass} disabled={pending || wait > 0}>
            {wait > 0 ? `שליחה חוזרת בעוד ${wait} שניות` : "שליחת קוד חדש"}
          </button>
        </form>
        <form action={action}>
          <input type="hidden" name="intent" value="restart" />
          <button className={linkClass} disabled={pending}>
            כתובת אחרת
          </button>
        </form>
      </div>
    </div>
  );
}

/** Seconds left until another code may be asked for. */
function useCountdown(since: number | undefined) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!since) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [since]);
  return since && now ? Math.max(0, RESEND_SECONDS - Math.floor((now - since) / 1000)) : 0;
}
