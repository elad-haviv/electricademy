import Image from "next/image";
import { Card } from "@electricademy/ui";
import { HiddenBadge } from "@/components/HiddenBadge";
import { CardLink, EditText } from "@/components/manage/EditText";
import { Tags } from "@/components/manage/Tags";
import { ItemTools } from "@/components/manage/ItemTools";
import type { Course } from "@/lib/courses";

export function CourseCard({ course }: { course: Course }) {
  return (
    <div className="relative">
    <CardLink href={course.href} label={course.title} className="block">
      <Card className="flex items-start gap-4 transition hover:ring-brand-400">
        <span className="relative aspect-[4/3] w-24 shrink-0 overflow-hidden rounded-xl bg-[#0d1a4a] sm:w-32">
          {course.image && <Image src={course.image} alt="" fill sizes="128px" className="object-cover" />}
        </span>
        <div className="flex-1 has-[[data-pencil]]:pe-8">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-bold"><EditText kind="course" id={course.slug} field="title">{course.title}</EditText></h3>
            <Tags kind="course" id={course.slug} title={course.title} tier="pro" />
            <HiddenBadge item={course} />
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400"><EditText kind="course" id={course.slug} field="description">{course.description}</EditText></p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {course.chapters.length} פרקים · כ־{course.hours} שעות · {course.audience}
          </p>
        </div>
      </Card>
    </CardLink>
    <ItemTools kind="course" id={course.slug} title={course.title} className="absolute end-3 top-3 z-10" />
    </div>
  );
}
