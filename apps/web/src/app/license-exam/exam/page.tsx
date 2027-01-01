import type { Metadata } from "next";
import { isExamLevel } from "@electricademy/content";
import { ExamSimulator } from "@/components/license-exam/ExamSimulator";
import { bankSummary, EXAM_SIZE, requireExamUser } from "@/lib/licenseExam";

export const metadata: Metadata = {
  title: "סימולציית בחינת רישוי",
  description: "50 שאלות אקראיות מהמאגר הרשמי של משרד העבודה, לפי סוג הרישיון: טכנאי, הנדסאי או מהנדס.",
  // members-only bank content: keep it out of search engines (robots.ts also disallows the path)
  robots: { index: false, follow: false },
};

export default async function ExamPage({ searchParams }: { searchParams: Promise<{ level?: string }> }) {
  const { level } = await searchParams;
  const initialLevel = isExamLevel(level) ? level : null;
  await requireExamUser(`/license-exam/exam${initialLevel ? `?level=${initialLevel}` : ""}`);
  const { meta, perLevel } = bankSummary();
  // it brings its own head, which gives way to the exam once that runs
  return <ExamSimulator poolSizes={perLevel} examSize={EXAM_SIZE} bankVersion={meta.version} initialLevel={initialLevel} />;
}
