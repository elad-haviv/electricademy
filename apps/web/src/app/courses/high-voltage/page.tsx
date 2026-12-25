import type { Metadata } from "next";
import { CourseLanding } from "@/components/courses/CourseLanding";
import { getCourse } from "@/lib/edits/catalog";
import { canView } from "@/lib/visibility";

// Depends on who is signed in: subscribers get the links into the course and their own progress.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const course = (await getCourse("high-voltage"))!;
  return (await canView(course)) ? { title: course.title, description: course.description } : {};
}

export default async function HighVoltageCoursePage() {
  const course = (await getCourse("high-voltage"))!;
  return (
    <CourseLanding course={course} examNote="בסוף הקורס מבחן גמר על מתקן שלא פגשתם.">
      הקורס מבוסס על תקנות החשמל ועל מקורות ציבוריים, והמפעל שבו בדוי. הוא אינו מקנה רישיון חשמלאי מסוייג, אינו מבטיח זכאות לבחינה ואינו מחליף קורס
      מפוקח, הכשרה מעשית או הרשאה של חשמלאי מהנדס. במתקן אמיתי פועלים רק לפי רישיון מתאים, הוראה בכתב ונוהלי המקום.
    </CourseLanding>
  );
}
