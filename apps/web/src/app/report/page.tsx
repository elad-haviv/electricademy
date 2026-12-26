import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { sheet } from "@/components/community/styles";
import { ReportForm } from "@/components/feedback/ReportForm";
import { cn } from "@electricademy/ui";
import { findSubject } from "@/lib/feedback/subject";

// What may be reported depends on what the visitor sees.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "דיווח על טעות", robots: { index: false } };

/** The report as a page of its own, for the course apps, which are outside the site's pages. */
export default async function ReportPage({ searchParams }: { searchParams: Promise<{ about?: string | string[]; spot?: string | string[] }> }) {
  const { about, spot } = await searchParams;
  if (typeof about !== "string") notFound();
  const place = typeof spot === "string" && spot ? spot : undefined;
  const subject = await findSubject(about, place);
  if (!subject) notFound();
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {/* a course app is not a page of the router */}
      <a href={subject.href} className="inline-flex min-h-11 items-center text-sm text-brand-700 dark:text-brand-300">
        → חזרה
      </a>
      <h1 className="text-2xl font-extrabold tracking-tight lg:text-3xl">מה לא בסדר כאן?</h1>
      <p className="text-slate-600 dark:text-slate-400">
        {subject.title}
        {subject.place && `, ${subject.place}`}
      </p>
      <div className={cn(sheet, "p-5 lg:p-7")}>
        <ReportForm about={about} marked={{ spot: place }} />
      </div>
      <p className="text-sm">
        <Link href="/notifications" className="font-semibold text-brand-700 underline underline-offset-4 dark:text-brand-300">
          הדיווחים שכבר שלחתם
        </Link>
      </p>
    </div>
  );
}
