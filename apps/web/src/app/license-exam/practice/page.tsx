import type { Metadata } from "next";
import { EXAM_TOPICS, type ExamTopic } from "@electricademy/content";
import { PracticeSession } from "@/components/license-exam/PracticeSession";
import { aiAvailableForCurrentUser } from "@/lib/askAi";
import { requireExamUser, topicCountsByLevel } from "@/lib/licenseExam";

export const metadata: Metadata = {
  title: "תרגול שאלות רישוי לפי נושא",
  description: "תרגול שאלות מהמאגר הרשמי לבחינות הרישוי בחשמל, לפי נושא או מתוך השאלות ששמרתם.",
  // members-only bank content: keep it out of search engines (robots.ts also disallows the path)
  robots: { index: false, follow: false },
};

export default async function PracticePage({ searchParams }: { searchParams: Promise<{ topic?: string; source?: string }> }) {
  const { topic, source } = await searchParams;
  await requireExamUser(`/license-exam/practice${source === "bookmarks" ? "?source=bookmarks" : topic ? `?topic=${encodeURIComponent(topic)}` : ""}`);
  const counts = topicCountsByLevel();
  return (
    <PracticeSession
      topicCounts={counts}
      // one topic, or a few with commas between them (the weak topics of an exam)
      initialTopics={[...new Set(String(topic ?? "").split(","))].filter((t): t is ExamTopic => Object.hasOwn(EXAM_TOPICS, t))}
      initialSource={source === "bookmarks" ? "bookmarks" : "topics"}
      aiEnabled={await aiAvailableForCurrentUser()}
    />
  );
}
