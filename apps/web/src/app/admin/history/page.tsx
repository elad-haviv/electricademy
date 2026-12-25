import Link from "next/link";
import { SectionHeading } from "@electricademy/ui";
import { UndoButton } from "@/components/manage/UndoButton";
import { manageButtonClass } from "@/components/manage/styles";
import { adminMetadata, managersOnly } from "@/lib/adminPage";
import { itemHref, itemTitle } from "@/lib/edits/info";
import { FIELD_LABELS, KIND_LABELS, parseKey, type EditField } from "@/lib/edits/keys";
import { listHistory } from "@/lib/edits/store";

export const dynamic = "force-dynamic";
export const generateMetadata = adminMetadata("היסטוריית שינויים");

const ACTIONS: Record<string, string> = { publish: "נשמר באתר", draft: "נשמרה טיוטה", discard: "נמחקה טיוטה", reset: "חזר לנוסח המקורי" };
const when = new Intl.DateTimeFormat("he-IL", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Jerusalem" });

function show(field: EditField | undefined, value: unknown): string {
  if (value === null || value === undefined) return "הנוסח המקורי";
  if (field === "public") return value ? "ציבורי" : "לא ציבורי";
  if (field === "body") return `תוכן של ${String(value).split(/\s+/).length} מילים`;
  if (field === "order") return (value as string[]).join(", ");
  if (field === "created") return (value as { title: string }).title;
  return String(value) || "ריק";
}

export default async function HistoryPage({ searchParams }: { searchParams: Promise<{ item?: string; before?: string }> }) {
  await managersOnly();
  const { item, before } = await searchParams;
  const one = typeof item === "string" && item.length <= 250 ? item : undefined;
  const { rows, more } = await listHistory({ item: one, before: Number(before) > 0 ? Math.floor(Number(before)) : undefined });
  const list = await Promise.all(
    rows.map(async (r) => {
      const key = parseKey(r.key);
      return { ...r, k: key, title: key ? await itemTitle(key.kind, key.id) : r.key };
    }),
  );
  return (
    <>
      <SectionHeading
        level={1}
        title="היסטוריית שינויים"
        subtitle={one ? "השינויים של פריט אחד." : "כל שינוי שנעשה מתוך האתר. אפשר לבטל כל אחד מהם."}
        action={one ? <Link href="/admin/history" className="text-sm font-bold text-violet-800 underline dark:text-violet-200">לכל השינויים</Link> : undefined}
      />
      <ul className="space-y-3">
        {list.map((r) => (
          <li key={r.id} className="space-y-2 rounded-2xl bg-white p-4 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700">
            <p className="flex flex-wrap items-baseline gap-x-2">
              {r.k ? (
                <Link href={itemHref(r.k.kind, r.k.id)} className="font-bold underline underline-offset-4">
                  {r.title}
                </Link>
              ) : (
                <bdi className="font-bold">{r.title}</bdi>
              )}
              <span className="text-sm">
                {r.k && `${KIND_LABELS[r.k.kind]} · ${FIELD_LABELS[r.k.field]} · `}
                {ACTIONS[r.action] ?? r.action}
              </span>
              <span className="ms-auto text-sm text-slate-600 dark:text-slate-400">
                {when.format(r.at)}
                {r.actor && ` · ${r.actor}`}
              </span>
            </p>
            <p className="line-clamp-3 text-sm leading-6">
              <b>לפני:</b> {show(r.k?.field, r.before)}
            </p>
            <p className="line-clamp-3 text-sm leading-6">
              <b>אחרי:</b> {show(r.k?.field, r.after)}
            </p>
            {r.k && <UndoButton id={r.id} />}
          </li>
        ))}
        {list.length === 0 && <li>עוד לא נעשו כאן שינויים.</li>}
      </ul>
      {more && (
        <Link href={`/admin/history?${new URLSearchParams({ ...(one && { item: one }), before: String(rows.at(-1)!.id) })}`} className={manageButtonClass("outline", "mt-4")}>
          שינויים ישנים יותר
        </Link>
      )}
    </>
  );
}
