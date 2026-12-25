import { FINAL_PROJECT_TRACK, isLessonPublic, lessonPath } from "@electricademy/content";
import { getLesson, getTrack } from "@/lib/edits/catalog";
import { seesHidden } from "@/lib/visibility";
import { ExaminerDeck, type DeckQuestion } from "./ExaminerDeck";

/** Every examiner question of the course in one place, read from the review lessons so that none is written twice. */
export async function ExaminerReview() {
  const track = (await getTrack(FINAL_PROJECT_TRACK))!;
  const admin = await seesHidden();
  const lessons = track.modules.flatMap((unit) => unit.lessons.filter((ref) => admin || isLessonPublic(track, unit, ref)).map((ref) => ({ unit, ref })));
  const found = await Promise.all(
    lessons.map(async ({ unit: module, ref }): Promise<DeckQuestion[]> => {
      const body = (await getLesson(track.slug, module.slug, ref.slug))?.body ?? "";
      const block = body.match(/<ExaminerQuestions[\s\S]*?\/>\n/)?.[0];
      const unit = block?.match(/unit="([^"]+)"/)?.[1];
      if (!block || !unit) return [];
      return [...block.matchAll(/question: "([^"]+)"/g)].map((m, i) => ({
        id: i === 0 ? unit : `${unit}-${i + 1}`,
        question: m[1]!,
        unit: module.label ? `יחידה ${module.label}` : module.title,
        href: `/tracks/${lessonPath(track.slug, module.slug, ref.slug)}`,
      }));
    }),
  );
  return <ExaminerDeck questions={found.flat()} />;
}
