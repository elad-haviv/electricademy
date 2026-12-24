import Image from "next/image";
import Link from "next/link";
import { Badge, Card } from "@electricademy/ui";
import { HiddenBadge } from "@/components/HiddenBadge";
import type { MAINTENANCE_COURSE } from "@/lib/courses";

export function CourseCard({ course }: { course: typeof MAINTENANCE_COURSE }) {
  return (
    <Link href={course.href} className="block">
      <Card className="flex items-start gap-4 transition hover:ring-brand-400">
        <span className="relative aspect-[4/3] w-24 shrink-0 overflow-hidden rounded-xl bg-[#0d1a4a] sm:w-32">
          <Image src={course.image} alt="" fill sizes="128px" className="object-cover" />
        </span>
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-bold">{course.title}</h3>
            <Badge tone="pro">Pro</Badge>
            <HiddenBadge item={course} />
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400">{course.description}</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {course.chapters.length} פרקים · כ־{course.hours} שעות · {course.audience}
          </p>
        </div>
      </Card>
    </Link>
  );
}
