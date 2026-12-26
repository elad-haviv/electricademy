import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { cn } from "@electricademy/ui";
import { NoticeItem } from "@/components/community/NoticeItem";
import { OwnReports } from "@/components/feedback/OwnReports";
import { NewsSettings } from "@/components/community/NewsSettings";
import { ReadAll } from "@/components/community/ReadAll";
import { sheet } from "@/components/community/styles";
import { SuspendedNote } from "@/components/community/SuspendedNote";
import { getReader, listNotices } from "@/lib/community/store";
import { listOwnFeedback } from "@/lib/feedback/store";
import { mutedNews } from "@/lib/newsStore";
import { getSessionUser } from "@/lib/session";

// Reads the database / session on every request.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "התראות", robots: { index: false } };

export default async function NotificationsPage() {
  if (!(await getSessionUser())) redirect("/login?callbackUrl=/notifications");
  const reader = await getReader();
  const [notices, muted, reports] = reader ? await Promise.all([listNotices(reader.id), mutedNews(reader.id), listOwnFeedback(reader.id)]) : [[], [], []];
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold lg:text-3xl">התראות</h1>
        {notices.some((n) => n.unread) && <ReadAll />}
      </div>
      {reader && <NewsSettings muted={muted} />}
      {reader?.suspended && <SuspendedNote reader={reader} />}
      {notices.length === 0 ? (
        <div className={cn(sheet, "p-8 text-center")}>
          <p className="font-bold">אין התראות</p>
          <p className="mt-1 text-slate-700 dark:text-slate-300">כאן יופיעו תגובות בדיונים שלכם, תיוגים וציטוטים, הודעות ממנהל האתר, וקורסים ומאמרים חדשים.</p>
        </div>
      ) : (
        <ul className={cn(sheet, "divide-y divide-slate-200 overflow-hidden dark:divide-slate-800")}>
          {notices.map((n) => (
            <NoticeItem key={n.id} n={n} />
          ))}
        </ul>
      )}
      {reports.length > 0 && <OwnReports reports={reports} />}
    </div>
  );
}
