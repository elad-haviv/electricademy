"use client";

import { useEffect, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button, Card } from "@electricademy/ui";
import { HiddenBadge } from "@/components/HiddenBadge";
import type { CategoryKind, CategoryLayout } from "@/lib/categories";
import { saveCategories } from "@/lib/categoryActions";

interface Item {
  slug: string;
  title: string;
  public?: boolean;
}

/** Value of "no category" in the select; not a possible category id. */
const NONE = "";

function moved<T>(list: T[], from: number, step: -1 | 1): T[] {
  const next = [...list];
  const [x] = next.splice(from, 1);
  next.splice(from + step, 0, x!);
  return next;
}

const iconButton =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-300 dark:hover:bg-slate-800";
const field = "rounded-lg border border-slate-400 bg-white px-3 py-2 text-slate-900 dark:border-slate-500 dark:bg-slate-950 dark:text-slate-100";

export function CategoryEditor({ kind, items, initial, revision: initialRevision }: { kind: CategoryKind; items: Item[]; initial: CategoryLayout; revision: number }) {
  const [layout, setLayout] = useState(initial);
  const [revision, setRevision] = useState(initialRevision);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [saving, startSaving] = useTransition();
  const bySlug = new Map(items.map((i) => [i.slug, i]));
  const isTracks = kind === "tracks";

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function change(next: Partial<CategoryLayout>) {
    setLayout((l) => ({ ...l, ...next }));
    setDirty(true);
    setMessage(null);
  }

  function moveTo(slug: string, categoryId: string) {
    const without = (list: string[]) => list.filter((s) => s !== slug);
    change({
      categories: layout.categories.map((c) => ({ ...c, items: c.id === categoryId ? [...without(c.items), slug] : without(c.items) })),
      none: categoryId === NONE ? [...without(layout.none), slug] : without(layout.none),
    });
  }

  function save() {
    startSaving(async () => {
      try {
        const result = await saveCategories(kind, layout, revision);
        if ("error" in result) return setMessage({ text: result.error, error: true });
        setRevision(result.revision);
        setDirty(false);
        setMessage({ text: "נשמר. האתר מעודכן." });
      } catch {
        setMessage({ text: "השמירה נכשלה. בדקו את החיבור ונסו שוב.", error: true });
      }
    });
  }

  const rows = (slugs: string[], categoryId: string, reorder?: (next: string[]) => void) => (
    <ul className="divide-y divide-slate-200 dark:divide-slate-800">
      {slugs.map((slug, i) => {
        const item = bySlug.get(slug);
        if (!item) return null;
        return (
          <li key={slug} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2">
            <span className="flex min-w-56 flex-1 flex-wrap items-center gap-2 font-semibold">
              {item.title}
              <HiddenBadge item={item} />
            </span>
            {isTracks && (
              <label className="flex items-center gap-2 py-2 text-sm">
                <input
                  type="checkbox"
                  className="size-5"
                  checked={layout.home.includes(slug)}
                  onChange={(e) => change({ home: e.target.checked ? [...layout.home, slug] : layout.home.filter((s) => s !== slug) })}
                />
                בדף הבית<span className="sr-only">: {item.title}</span>
              </label>
            )}
            <select aria-label={`הקטגוריה של ${item.title}`} value={categoryId} onChange={(e) => moveTo(slug, e.target.value)} className={`${field} w-48 text-sm`}>
              {layout.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name || "(בלי שם)"}
                </option>
              ))}
              <option value={NONE}>ללא קטגוריה</option>
            </select>
            {isTracks && reorder && (
              <span className="flex">
                <button type="button" className={iconButton} disabled={i === 0} aria-label={`להזיז למעלה: ${item.title}`} onClick={() => reorder(moved(slugs, i, -1))}>
                  <ArrowUp className="size-4" aria-hidden />
                </button>
                <button type="button" className={iconButton} disabled={i === slugs.length - 1} aria-label={`להזיז למטה: ${item.title}`} onClick={() => reorder(moved(slugs, i, 1))}>
                  <ArrowDown className="size-4" aria-hidden />
                </button>
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="space-y-4">
      {layout.categories.map((c, i) => (
        <Card key={c.id}>
          <div className="flex flex-wrap items-center gap-2">
            <input
              aria-label={`שם קטגוריה ${i + 1}`}
              value={c.name}
              maxLength={60}
              placeholder="שם הקטגוריה"
              onChange={(e) => change({ categories: layout.categories.map((x) => (x.id === c.id ? { ...x, name: e.target.value } : x)) })}
              className={`${field} min-w-48 flex-1 text-lg font-bold`}
            />
            <button type="button" className={iconButton} disabled={i === 0} aria-label={`להזיז קטגוריה למעלה: ${c.name}`} onClick={() => change({ categories: moved(layout.categories, i, -1) })}>
              <ArrowUp className="size-5" aria-hidden />
            </button>
            <button
              type="button"
              className={iconButton}
              disabled={i === layout.categories.length - 1}
              aria-label={`להזיז קטגוריה למטה: ${c.name}`}
              onClick={() => change({ categories: moved(layout.categories, i, 1) })}
            >
              <ArrowDown className="size-5" aria-hidden />
            </button>
            <button
              type="button"
              className={iconButton}
              aria-label={`למחוק קטגוריה: ${c.name}`}
              onClick={() => change({ categories: layout.categories.filter((x) => x.id !== c.id), none: [...layout.none, ...c.items] })}
            >
              <Trash2 className="size-5" aria-hidden />
            </button>
          </div>
          <div className="mt-2">
            {c.items.length === 0 && <p className="py-2 text-sm text-slate-600 dark:text-slate-400">הקטגוריה ריקה ולא מוצגת באתר.</p>}
            {rows(c.items, c.id, (next) => change({ categories: layout.categories.map((x) => (x.id === c.id ? { ...x, items: next } : x)) }))}
          </div>
        </Card>
      ))}
      {layout.none.length > 0 && (
        <Card>
          <h2 className="text-lg font-bold">ללא קטגוריה</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">מוצגים באתר בסוף הרשימה, תחת &quot;נושאים נוספים&quot;.</p>
          <div className="mt-2">{rows(layout.none, NONE, (next) => change({ none: next }))}</div>
        </Card>
      )}
      <Button variant="secondary" type="button" onClick={() => change({ categories: [...layout.categories, { id: `c-${Date.now().toString(36)}`, name: "", items: [] }] })}>
        <Plus className="size-4" aria-hidden />
        קטגוריה חדשה
      </Button>
      <div className="sticky bottom-20 z-10 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-300 bg-white p-3 shadow-lg md:bottom-4 dark:border-slate-700 dark:bg-slate-900">
        <Button type="button" onClick={save} disabled={!dirty || saving}>
          {saving ? "שומר..." : "שמירה"}
        </Button>
        <p role="status" className={`text-sm font-semibold ${message?.error ? "text-rose-700 dark:text-rose-300" : ""}`}>
          {message?.text ?? (dirty ? "יש שינויים שלא נשמרו." : "")}
        </p>
      </div>
    </div>
  );
}
