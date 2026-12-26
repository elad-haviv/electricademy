import Link from "next/link";
import { MessagesSquare } from "lucide-react";
import { repliesText } from "@/lib/community/labels";
import { listThreads } from "@/lib/community/store";

/** What was asked in the community about a lesson, at its end. Nothing is shown until there is a question. */
export async function LessonQuestions({ path }: { path: string }) {
  // a lesson is read also when the database is down
  const found = await listThreads({ lesson: path, limit: 3 }).catch(() => null);
  if (!found?.rows.length) return null;
  return (
    <section aria-labelledby="lesson-questions" className="mt-12 rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200 dark:bg-slate-800/60 dark:ring-slate-700">
      <h2 id="lesson-questions" className="flex items-center gap-2 font-bold">
        <MessagesSquare className="size-5" aria-hidden />
        שאלות על השיעור
      </h2>
      <ul className="mt-1 divide-y divide-slate-200 dark:divide-slate-700">
        {found.rows.map((t) => (
          <li key={t.id}>
            <Link href={`/community/${t.id}`} className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 py-2 hover:text-brand-700 dark:hover:text-brand-300">
              <span className="font-semibold">{t.title}</span>
              <span className="text-sm text-slate-600 dark:text-slate-400">{t.solved ? "נפתר" : repliesText(t.replies)}</span>
            </Link>
          </li>
        ))}
      </ul>
      {found.more && (
        <Link href={`/community?lesson=${encodeURIComponent(path)}`} className="mt-1 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
          לכל השאלות על השיעור
        </Link>
      )}
    </section>
  );
}
