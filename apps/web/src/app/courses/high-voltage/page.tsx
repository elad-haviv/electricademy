import type { Metadata } from "next";
import { CourseLanding } from "@/components/courses/CourseLanding";
import { HIGH_VOLTAGE_COURSE as course } from "@/lib/courses";
import { canView } from "@/lib/visibility";

// Depends on who is signed in: subscribers get the links into the course and their own progress.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return (await canView(course)) ? { title: course.title, description: course.description } : {};
}

export default function HighVoltageCoursePage() {
  return (
    <CourseLanding course={course} examNote="בסוף הקורס מבחן גמר על מתקן שלא פגשתם.">
      הקורס מבוסס על תקנות החשמל ועל מקורות ציבוריים, והמפעל שבו בדוי. הוא אינו מקנה רישיון חשמלאי מסוייג, אינו מבטיח זכאות לבחינה ואינו מחליף קורס
      מפוקח, הכשרה מעשית או הרשאה של חשמלאי מהנדס. במתקן אמיתי פועלים רק לפי רישיון מתאים, הוראה בכתב ונוהלי המקום.
    </CourseLanding>
  );
}
