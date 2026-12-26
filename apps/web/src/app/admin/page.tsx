import Link from "next/link";
import { eq } from "drizzle-orm";
import { SectionHeading } from "@electricademy/ui";
import { contentRequests, getDb } from "@electricademy/db";
import { AttentionList } from "@/components/manage/AttentionList";
import { ContentTable } from "@/components/manage/ContentTable";
import { NewArticle } from "@/components/manage/NewArticle";
import { adminMetadata, managersOnly } from "@/lib/adminPage";
import { countCommunityWork } from "@/lib/community/store";
import { countOpenFeedback } from "@/lib/feedback/store";
import { getLayout } from "@/lib/categoryStore";
import { listAttention, listContent } from "@/lib/edits/info";

export const dynamic = "force-dynamic";
export const generateMetadata = adminMetadata("מרכז הניהול");

export default async function AdminPage() {
  await managersOnly();
  const [attention, content, notes, layout, community, feedback] = await Promise.all([listAttention(), listContent(), getDb().$count(contentRequests, eq(contentRequests.status, "open")), getLayout("articles"), countCommunityWork(), countOpenFeedback()]);
  return (
    <div className="space-y-10">
      <SectionHeading level={1} title="מרכז הניהול" subtitle="רק מנהלי האתר רואים את העמודים האלה." />
      <section aria-labelledby="attention">
        <h2 id="attention" className="mb-3 text-xl font-bold">
          מחכה לך
        </h2>
        {attention.length > 0 ? <AttentionList items={attention} /> : <p>אין טיוטות ואין נוסחים שצריך לבחור ביניהם.</p>}
        {community > 0 && (
          <p className="mt-3">
            <Link href="/admin/community" className="font-bold text-violet-800 underline dark:text-violet-200">
              {community === 1 ? "הודעה אחת בקהילה מחכה לבדיקה" : `${community} הודעות בקהילה מחכות לבדיקה`}
            </Link>
          </p>
        )}
        {feedback > 0 && (
          <p className="mt-3">
            <Link href="/admin/feedback" className="font-bold text-violet-800 underline dark:text-violet-200">
              {feedback === 1 ? "דיווח אחד על טעות מחכה להחלטה" : `${feedback} דיווחים על טעויות מחכים להחלטה`}
            </Link>
          </p>
        )}
        {notes > 0 && (
          <p className="mt-3">
            <Link href="/admin/notes" className="font-bold text-violet-800 underline dark:text-violet-200">
              {notes === 1 ? "הערה פתוחה אחת ל-Claude" : `${notes} הערות פתוחות ל-Claude`}
            </Link>
          </p>
        )}
      </section>
      <section aria-labelledby="content">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 id="content" className="text-xl font-bold">
            כל התוכן
          </h2>
          <NewArticle categories={layout.categories.map((c) => ({ id: c.id, name: c.name }))} />
        </div>
        <ContentTable rows={content} />
      </section>
    </div>
  );
}
