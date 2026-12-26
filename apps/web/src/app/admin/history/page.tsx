import Link from "next/link";
import { SectionHeading } from "@electricademy/ui";
import { UndoButton } from "@/components/manage/UndoButton";
import { manageButtonClass } from "@/components/manage/styles";
import { writerLabel } from "@/lib/writers";
import { adminMetadata, managersOnly } from "@/lib/adminPage";
import { splitBlocks } from "@/lib/edits/mdx";
import { baseItem, itemHref, itemTitle } from "@/lib/edits/info";
import { FIELD_LABELS, KIND_LABELS, parseKey, PRICE_TAG, type EditField } from "@/lib/edits/keys";
import { listHistory } from "@/lib/edits/store";

export const dynamic = "force-dynamic";
export const generateMetadata = adminMetadata("היסטוריית שינויים");

const ACTIONS: Record<string, string> = { publish: "נשמר באתר", draft: "נשמרה טיוטה", discard: "נמחקה טיוטה", reset: "חזר לנוסח המקורי" };
const when = new Intl.DateTimeFormat("he-IL", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Jerusalem" });

/** The first places that differ between two texts, so that a line of the history says what was changed. */
function changed(before: string, after: string): [string, string] {
  const [a, b] = [splitBlocks(before), splitBlocks(after)];
  const only = (x: string[], y: string[]) => x.filter((block) => !y.includes(block)).join(" … ").slice(0, 600) || "אין כאן קטע אחר";
  return [only(a, b), only(b, a)];
}

function show(field: EditField | undefined, value: unknown): string {
  if (value === null || value === undefined) return "הנוסח המקורי";
  if (field === "public") return value ? "ציבורי" : "לא ציבורי";
  if (field === "tier") return value === "pro" ? "Pro" : "חינם";
  if (field === "tags") return (value as string[]).map((t) => (t === PRICE_TAG ? "Pro או חינם" : t)).join(", ") || "בלי תגיות";
  if (field === "image" && value === "") return "בלי תמונה";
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
      const title = key ? await itemTitle(key.kind, key.id) : r.key;
      const base = key && (r.before === null || r.after === null) ? (await baseItem(key.kind, key.id))?.[key.field] : null;
      let texts: [string, string] = [show(key?.field, r.before), show(key?.field, r.after)];
      if (key?.field === "body") texts = changed(String(r.before ?? base ?? ""), String(r.after ?? base ?? ""));
      if (key?.field === "order") {
        const kind = key.kind === "track" ? "module" : "lesson";
        const names = (order: unknown) => Promise.all(((order ?? base ?? []) as string[]).map((slug) => itemTitle(kind, `${key.id}/${slug}`)));
        texts = [(await names(r.before)).join(", "), (await names(r.after)).join(", ")];
      }
      if (key?.field === "writer") texts = await Promise.all([r.before ?? base, r.after ?? base].map((id) => writerLabel(String(id ?? "")))) as [string, string];
      return { ...r, k: key, title, texts };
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
              <b>לפני:</b> {r.texts[0]}
            </p>
            <p className="line-clamp-3 text-sm leading-6">
              <b>אחרי:</b> {r.texts[1]}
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
