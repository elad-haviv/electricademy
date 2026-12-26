import "server-only";
import { getModule } from "../edits/catalog";
import { canViewLesson } from "../visibility";

/** The lesson of a "track/module/lesson" path, when the reader may see it. */
export async function lessonTitle(path: string): Promise<{ path: string; title: string } | null> {
  if (!(await canViewLesson(path))) return null;
  const [track = "", module = "", slug] = path.split("/");
  const lesson = (await getModule(track, module))?.module.lessons.find((l) => l.slug === slug);
  return lesson ? { path, title: lesson.title } : null;
}
