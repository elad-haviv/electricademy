import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { getDb, users } from "@electricademy/db";
import { SectionHeading } from "@electricademy/ui";
import { sheet } from "@/components/community/styles";
import { SuspendedNote } from "@/components/community/SuspendedNote";
import { ProfileForm } from "@/components/profile/ProfileForm";
import { getReader } from "@/lib/community/store";
import { getViewMode } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "הפרופיל שלי", robots: { index: false } };

export default async function EditProfilePage() {
  const reader = await getReader();
  if (!reader) redirect((await getViewMode()) ? "/dashboard" : "/login?callbackUrl=/dashboard/profile");
  const [row] = await getDb().select({ bio: users.bio }).from(users).where(eq(users.id, reader.id)).limit(1);
  return (
    <div className="max-w-2xl space-y-6">
      <Link href="/dashboard" className="text-sm text-brand-700 dark:text-brand-300">
        → האזור שלי
      </Link>
      <SectionHeading level={1} title="הפרופיל שלי" subtitle="כך רואים אתכם באתר: ליד מה שכתבתם בקהילה, ובמאמרים שאתם כותבים." />
      <div className={`${sheet} p-5 lg:p-8`}>
        {reader.suspended ? <SuspendedNote reader={reader} /> : <ProfileForm id={reader.id} manager={reader.manager} name={reader.chosen ?? ""} bio={row?.bio ?? ""} picture={reader.picture} />}
      </div>
    </div>
  );
}
