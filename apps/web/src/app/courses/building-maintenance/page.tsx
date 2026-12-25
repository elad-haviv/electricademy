import type { Metadata } from "next";
import { CourseLanding } from "@/components/courses/CourseLanding";
import { getCourse } from "@/lib/edits/catalog";
import { canView } from "@/lib/visibility";

// Depends on who is signed in: subscribers get the links into the course and their own progress.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const course = (await getCourse("building-maintenance"))!;
  return (await canView(course)) ? { title: course.title, description: course.description } : {};
}

export default async function MaintenanceCoursePage() {
  const course = (await getCourse("building-maintenance"))!;
  return (
    <CourseLanding course={course} examNote="בסוף הקורס מבחן גמר על בניין שלא פגשתם.">
      הקורס מבוסס על מקורות ציבוריים ואינו מצטט את נוסח ת״י 1525, שנמכר במכון התקנים. הוא אינו הסמכה ואינו ייעוץ מקצועי או משפטי. לפני החלטה
      מחייבת בודקים את הנוסח הרשמי העדכני.
    </CourseLanding>
  );
}
