// the questions sit in a component that is not edited from the site, so the repository's text is the right one
// eslint-disable-next-line no-restricted-imports
import { FINAL_PROJECT_TRACK, getLesson, isLessonPublic, lessonPath } from "@electricademy/content";
import { getTrack } from "@/lib/edits/catalog";
import { seesHidden } from "@/lib/visibility";
import { ExaminerDeck, type DeckQuestion } from "./ExaminerDeck";

/** Every examiner question of the course in one place, read from the review lessons so that none is written twice. */
export async function ExaminerReview() {
  const track = (await getTrack(FINAL_PROJECT_TRACK))!;
  const admin = await seesHidden();
  const questions = track.modules.flatMap((module) =>
    module.lessons.flatMap((ref): DeckQuestion[] => {
      if (!admin && !isLessonPublic(track, module, ref)) return [];
      const body = getLesson(track.slug, module.slug, ref.slug)?.body ?? "";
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
  return <ExaminerDeck questions={questions} />;
}
