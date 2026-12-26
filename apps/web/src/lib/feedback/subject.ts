import "server-only";
import { getInterpretation, loadExamBank, type Track } from "@electricademy/content";
import { COURSES } from "@/lib/courses";
import { placeOf, toolTitle, TOOLS_MODULE } from "@/lib/courses/trackPlaces";
import { getArticle, getCourse, getTrack, getTracks } from "@/lib/edits/catalog";
import { getLawDoc } from "@/lib/law";
import { getSimulator } from "@/lib/simulators";
import { getTool } from "@/lib/tools";
import { canView, canViewLesson } from "@/lib/visibility";

/** The content that a report is about, as the server knows it. */
export interface Subject {
  title: string;
  href: string;
  /** Where in it, when the server can tell better than the page. */
  place?: string;
}

const HEADING_ID = /^[\p{L}\p{N}._-]{1,160}$/u;
const at = (href: string, spot?: string) => (spot && HEADING_ID.test(spot) ? `${href}#${encodeURIComponent(spot)}` : href);

const courseTitle = (track: Track, module: string, lesson: string) =>
  module === TOOLS_MODULE ? toolTitle(track.course!, track.modules, lesson) : (track.modules.find((m) => m.slug === module)?.lessons.find((l) => l.slug === lesson)?.title ?? null);

/**
 * Finds what `about` names ("article:<slug>", "lesson:<path>", ...), or null when there is no such content for the person
 * who is asking. `spot` is the exact place: the id of a heading, the number of a screen, or a route of a course app.
 */
export async function findSubject(about: string, spot?: string): Promise<Subject | null> {
  const cut = about.indexOf(":");
  const [kind, id] = [about.slice(0, cut), about.slice(cut + 1)];
  if (cut < 1 || !id) return null;
  switch (kind) {
    case "article": {
      const article = await getArticle(id);
      return article && (await canView(article.meta)) ? { title: article.meta.title, href: at(`/articles/${article.meta.slug}`, spot) } : null;
    }
    case "lesson": {
      const [trackSlug = "", module = "", lesson = "", ...rest] = id.split("/");
      const track = await getTrack(trackSlug);
      if (!track || rest.length) return null;
      if (track.course) {
        const title = courseTitle(track, module, lesson);
        if (!title || !(await canView(track))) return null;
        const screen = /^[1-9]\d?$/.test(spot ?? "") ? spot : undefined;
        return { title: `${title} (${track.title})`, href: `/tracks/${track.slug}/${module}/${lesson}${screen ? `?screen=${screen}` : ""}`, place: screen && `מסך ${screen}` };
      }
      const ref = track.modules.find((m) => m.slug === module)?.lessons.find((l) => l.slug === lesson);
      return ref && (await canViewLesson(id)) ? { title: `${ref.title} (${track.title})`, href: at(`/tracks/${track.slug}/${module}/${lesson}`, spot) } : null;
    }
    case "course": {
      const course = COURSES.some((c) => c.slug === id) ? await getCourse(id) : null;
      if (!course || !(await canView(course))) return null;
      const place = spot ? placeOf(id, spot) : null;
      if (!place) return { title: course.title, href: `/courses/${course.slug}` };
      // the outline of a course is that of the track made of it
      const track = (await getTracks()).find((t) => t.course === id);
      const title = track && courseTitle(track, place.module, place.lesson);
      return { title: title ? `${title} (${course.title})` : course.title, href: `${course.appHref}${spot!.split("?")[0]}`, place: place.screen ? `מסך ${place.screen}` : undefined };
    }
    case "law": {
      const doc = getLawDoc(id);
      return doc && { title: doc.title, href: at(`/law/${id}`, spot) };
    }
    case "interpretation": {
      const i = getInterpretation(id);
      return i ? { title: `${i.title} (פירוש ${i.number})`, href: at(`/law/interpretations/${i.id}`, spot) } : null;
    }
    case "tool": {
      const found = getTool(id);
      return found ? { title: found.tool.title, href: `/tools/${found.tool.slug}` } : null;
    }
    case "sim": {
      const sim = await getSimulator(id);
      return sim && { title: sim.name, href: `/simulators/${sim.slug}` };
    }
    case "exam": {
      const q = /^\d{1,6}$/.test(id) ? loadExamBank().byNumber.get(Number(id)) : undefined;
      return q ? { title: `שאלה ${q.n} במאגר בחינות הרישוי`, href: `/license-exam/q/${q.n}` } : null;
    }
    default:
      return null;
  }
}
