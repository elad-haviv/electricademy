import Link from "next/link";
import type { InlineField } from "@/components/manage/inlineStore";
import { ManageChip } from "@/components/manage/ManageChip";
import { NewCategory } from "@/components/manage/NewCategory";
import type { CategoryKind } from "@/lib/categories";
import { chip } from "./chip";

/** A row of links that filter the page it is on. With `manage`, a category carries its manager's tools. */
export function CategoryChips({ label, options, manage }: { label: string; options: { key: string; name: string; count?: number; href: string; active: boolean }[]; manage?: { kind: CategoryKind; fields: Record<string, InlineField>; /** How many each one holds, when `count` is of part of them. */ totals?: Record<string, number> } | null }) {
  return (
    <nav aria-label={label} className="mb-4 flex gap-2 max-md:-mx-4 max-md:max-w-[100vw] max-md:overflow-x-auto max-md:px-4 max-md:pb-1 md:flex-wrap [&>*]:shrink-0">
      {options.map((o) => {
        const field = manage?.fields[o.key];
        if (field) return <ManageChip key={o.key} kind={manage.kind} id={o.key} field={field} name={o.name} count={o.count ?? 0} total={manage.totals?.[o.key]} href={o.href} active={o.active} />;
        return (
          <Link key={o.key} href={o.href} scroll={false} aria-current={o.active ? "true" : undefined} className={chip(o.active)}>
            {o.name}
            {o.count !== undefined && ` (${o.count})`}
          </Link>
        );
      })}
      {manage && <NewCategory kind={manage.kind} />}
    </nav>
  );
}
