"use client";

import { useActionState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@electricademy/ui";
import { joinWaitlist, toggleLessonComplete, type FormState } from "@/lib/actions";

const inputClass =
  "w-full rounded-xl bg-white px-3 py-2 ring-1 ring-control outline-none focus:ring-2 focus:ring-brand-600 dark:bg-slate-950 dark:ring-control-dark dark:focus:ring-brand-300";

function FormError({ state }: { state: FormState }) {
  return state?.error ? (
    <p role="alert" className="text-sm font-medium text-rose-700 dark:text-rose-300">
      {state.error}
    </p>
  ) : null;
}

export function WaitlistForm({ product }: { product: "license-exam" | "blue-grid" }) {
  const [state, action, pending] = useActionState(joinWaitlist, undefined);
  if (state?.ok) {
    return (
      <p role="status" className="rounded-xl bg-emerald-50 p-4 font-medium text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
        תודה! נעדכן אתכם ברגע שנפתח. ⚡
      </p>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-2 sm:flex-row">
      <input type="hidden" name="product" value={product} />
      <input type="email" name="email" required placeholder="האימייל שלכם" dir="ltr" className={inputClass} aria-label="אימייל" />
      <Button disabled={pending} className="shrink-0">
        {pending ? "שולח…" : "עדכנו אותי"}
      </Button>
      <FormError state={state} />
    </form>
  );
}

export function LessonCompleteButton({ lessonPath, completed }: { lessonPath: string; completed: boolean }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant={completed ? "secondary" : "primary"}
      disabled={pending}
      onClick={() => startTransition(() => toggleLessonComplete(lessonPath, !completed))}
    >
      {completed ? "✓ השיעור הושלם (לביטול)" : "סימון השיעור כהושלם"}
    </Button>
  );
}

/** Marks the lesson as finished and opens the next one, in one press. */
export function CompleteAndNextButton({ lessonPath, href, label }: { lessonPath: string; href: string; label: string }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  return (
    <Button
      variant="spark"
      disabled={pending}
      className="min-h-13 px-6 text-base!"
      onClick={() =>
        startTransition(async () => {
          await toggleLessonComplete(lessonPath, true);
          router.push(href);
        })
      }
    >
      {label} ←
    </Button>
  );
}
