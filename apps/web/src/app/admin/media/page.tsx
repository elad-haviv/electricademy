import { SectionHeading } from "@electricademy/ui";
import { MediaManager } from "@/components/manage/MediaManager";
import { adminMetadata, managersOnly } from "@/lib/adminPage";

export const dynamic = "force-dynamic";
export const generateMetadata = adminMetadata("ספריית מדיה");

export default async function MediaPage() {
  await managersOnly();
  return (
    <>
      <SectionHeading level={1} title="ספריית מדיה" subtitle="תמונות, סרטוני MP4 וקובצי PDF. מי שיש לו את הכתובת של קובץ יכול לפתוח אותו, גם אם הוא עוד לא מופיע באף עמוד." />
      <MediaManager />
    </>
  );
}
