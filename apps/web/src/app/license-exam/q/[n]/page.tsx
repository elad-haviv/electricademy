import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { buttonClass, cn } from "@electricademy/ui";
import { EXAM_TOPICS, loadExamBank } from "@electricademy/content";
import { PageHead } from "@/components/PageHead";
import { asideColumn, asideGrid, besideAside } from "@/components/reading/columns";
import { asideLinkClass, AsideLinks } from "@/components/reading/ReadingPage";
import { BankQuestionCard } from "@/components/license-exam/BankQuestionCard";
import { aiAvailableForCurrentUser } from "@/lib/askAi";
import { ExamDiscussion } from "@/components/license-exam/ExamDiscussion";
import { LimitNotice } from "@/components/license-exam/LimitNotice";
import { guardExamContent } from "@/lib/contentGuard";
import { requireExamUser, toClient } from "@/lib/licenseExam";

// The discussion reads the database and the session on every request.
export const dynamic = "force-dynamic";

const find = (n: string) => (/^\d+$/.test(n) ? loadExamBank().byNumber.get(Number(n)) : undefined);

export async function generateMetadata({ params }: { params: Promise<{ n: string }> }): Promise<Metadata> {
  const q = find((await params).n);
  if (!q) return {};
  // no question text here: metadata is rendered even for guests on their way to the login page
  return {
    title: `שאלה ${q.n} · מאגר בחינות רישוי בחשמל`,
    description: "שאלה מהמאגר הרשמי לבחינות הרישוי בחשמל, עם תשובה, הסבר ודיון. למשתמשים רשומים.",
    robots: { index: false, follow: false },
  };
}

export default async function QuestionPage({ params }: { params: Promise<{ n: string }> }) {
  const q = find((await params).n);
  if (!q) notFound();
  const user = await requireExamUser(`/license-exam/q/${q.n}`);
  const { count } = loadExamBank().meta;
  const guard = await guardExamContent(user.id, { view: [q.n] });
  const others = (
    <nav aria-label="מעבר בין שאלות" className="flex gap-2">
      {q.n > 1 && (
        <Link href={`/license-exam/q/${q.n - 1}`} prefetch={false} className={buttonClass("secondary", "min-h-11")}>
          → שאלה {q.n - 1}
        </Link>
      )}
      {q.n < count && (
        <Link href={`/license-exam/q/${q.n + 1}`} prefetch={false} className={buttonClass("secondary", "min-h-11")}>
          שאלה {q.n + 1} ←
        </Link>
      )}
    </nav>
  );
  const law = EXAM_TOPICS[q.topic].law;
  return (
    <>
      <PageHead
        crumbs={
          <>
            <Link href="/license-exam">סימולטור בחינות רישוי</Link> / <Link href="/license-exam/browse">מאגר</Link> / <Link href={`/license-exam/browse?topic=${q.topic}`}>{EXAM_TOPICS[q.topic].title}</Link>
          </>
        }
        title={`שאלה ${q.n}`}
        action={others}
      />
      <div className={cn("mt-8", asideGrid)}>
        <div className={asideColumn}>
          <AsideLinks title="ממשיכים מכאן">
            <li>
              <Link href={`/license-exam/practice?topic=${q.topic}`} className={asideLinkClass}>
                תרגול הנושא: {EXAM_TOPICS[q.topic].title}
              </Link>
            </li>
            {law && (
              <li>
                <Link href={`/law/${law}`} className={asideLinkClass}>
                  התקנות בנושא
                </Link>
              </li>
            )}
            <li>
              <Link href="/license-exam/exam" className={asideLinkClass}>
                סימולציית בחינה
              </Link>
            </li>
          </AsideLinks>
        </div>
        <div className={cn(besideAside, "space-y-8")}>
          {guard.ok ? (
            <>
              <BankQuestionCard q={toClient(q)} link={false} aiEnabled={await aiAvailableForCurrentUser()} />
              <ExamDiscussion n={q.n} userId={user.id} />
            </>
          ) : (
            <LimitNotice notice={guard} />
          )}
        </div>
      </div>
    </>
  );
}
