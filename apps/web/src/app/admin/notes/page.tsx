import Link from "next/link";
import { desc } from "drizzle-orm";
import { SectionHeading } from "@electricademy/ui";
import { contentRequests, getDb } from "@electricademy/db";
import { NoteStatus } from "@/components/manage/NoteStatus";
import { adminMetadata, managersOnly } from "@/lib/adminPage";

export const dynamic = "force-dynamic";
export const generateMetadata = adminMetadata("הערות ל-Claude");

const STATUS = { open: "פתוחה", in_progress: "בעבודה", waiting: "מחכה לתשובה שלך", closed: "סגורה" };
const when = new Intl.DateTimeFormat("he-IL", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Jerusalem" });

export default async function NotesPage() {
  await managersOnly();
  const rows = await getDb().select().from(contentRequests).orderBy(desc(contentRequests.id)).limit(200);
  const notes = [...rows.filter((r) => r.status !== "closed"), ...rows.filter((r) => r.status === "closed")];
  return (
    <>
      <SectionHeading level={1} title="הערות ל-Claude" subtitle='הערות שהשארת על עמודים באתר. Claude קורא אותן כשמבקשים ממנו בפרויקט, למשל "תטפל בהערות מהאתר".' />
      <ul className="space-y-3">
        {notes.map((n) => (
          <li key={n.id} className="space-y-2 rounded-2xl bg-white p-4 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700">
            <p className="flex flex-wrap items-center gap-2 text-sm">
              <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-bold text-violet-900 dark:bg-violet-950 dark:text-violet-200">{STATUS[n.status]}</span>
              <Link href={n.path} className="min-w-0 truncate underline underline-offset-4">
                <bdi>{n.path}</bdi>
              </Link>
              <span className="ms-auto text-slate-600 dark:text-slate-400">{when.format(n.createdAt)}</span>
            </p>
            {n.excerpt && <blockquote className="line-clamp-4 border-s-4 border-slate-300 ps-3 text-sm dark:border-slate-600">{n.excerpt}</blockquote>}
            <p className="leading-7 whitespace-pre-wrap">{n.note}</p>
            {n.answer && (
              <p className="leading-7 whitespace-pre-wrap">
                <b>תשובה:</b> {n.answer}
              </p>
            )}
            <NoteStatus id={n.id} closed={n.status === "closed"} />
          </li>
        ))}
        {notes.length === 0 && <li>עוד אין הערות. אפשר להשאיר הערה מכל עמוד, דרך &quot;ניהול&quot;.</li>}
      </ul>
    </>
  );
}
