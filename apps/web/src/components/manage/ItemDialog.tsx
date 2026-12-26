"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Eye, EyeOff, FileText, GripVertical, History } from "lucide-react";
import { cn } from "@electricademy/ui";
import { Modal } from "@/components/Modal";
import { dropEdit, getItemInfo, keepMine, removeArticle, saveField, setPublic, undoLast } from "@/lib/edits/actions";
import type { FieldInfo, ItemInfo } from "@/lib/edits/info";
import { editKey, type EditKind } from "@/lib/edits/keys";
import { MediaPicker } from "./MediaPicker";
import { call, iconButtonClass, ManageButton, manageButtonClass, manageField, StatusLine, useAction } from "./ui";

/** Everything about one item in one place: whether it is public, its names and texts, and the order of what is in it. */
export function ItemDialog({ kind, id, title, onClose }: { kind: EditKind; id: string; title: string; onClose: () => void }) {
  const [info, setInfo] = useState<ItemInfo | null>(null);
  const [error, setError] = useState("");
  const [fieldsDirty, setDirty] = useState(false);
  const [orderDirty, setOrderDirty] = useState(false);
  const dirty = fieldsDirty || orderDirty;
  const [leaving, setLeaving] = useState(false);
  // a new number loads the item again, after something in it was saved
  const [turn, setTurn] = useState(0);

  useEffect(() => {
    let here = true;
    void call(() => getItemInfo(kind, id)).then((r) => {
      if (!here) return;
      if (r.ok) setInfo(r.info);
      else setError(r.error);
    });
    return () => {
      here = false;
    };
  }, [kind, id, turn]);

  const reload = () => setTurn((t) => t + 1);
  return (
    <Modal title={kind === "site" ? "עריכת טקסט" : `עריכה: ${info?.title ?? title}`} size="lg" onClose={() => (dirty ? setLeaving(true) : onClose())} className="max-h-[92dvh]">
      <div className="space-y-6 overflow-y-auto px-5 pb-5">
        {leaving && (
          <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl bg-amber-50 p-3 text-sm font-semibold ring-1 ring-amber-300 dark:bg-amber-950 dark:ring-amber-700">
            לצאת בלי לשמור?
            <ManageButton onClick={() => setLeaving(false)}>המשך עריכה</ManageButton>
            <ManageButton look="quiet" onClick={onClose}>
              יציאה בלי שמירה
            </ManageButton>
          </div>
        )}
        {error && <StatusLine message={{ text: error, error: true }} />}
        {!info && !error && <p role="status">טוען...</p>}
        {info && (
          <>
            {info.publicity && <Publicity info={info} onSaved={reload} />}
            <Fields info={info} onDirty={setDirty} onSaved={reload} />
            {info.order && <Order info={info} onDirty={setOrderDirty} onSaved={reload} />}
            <Extras info={info} onClose={onClose} />
          </>
        )}
      </div>
    </Modal>
  );
}

function Publicity({ info, onSaved }: { info: ItemInfo; onSaved: () => void }) {
  const p = info.publicity!;
  const [asking, setAsking] = useState(false);
  const { busy, message, setMessage, act } = useAction();
  const verb = p.value ? "הסתרה" : "פרסום";

  async function change() {
    const done = await act(() => setPublic(info.kind, info.id, !p.value, p.revision), p.value ? "מוסתר. מבקרים כבר לא רואים את זה." : "פורסם. האתר מעודכן.");
    if (!done) return;
    setAsking(false);
    onSaved();
    setMessage((m) => m && { ...m, action: <Undo onUndo={() => undo(done.revision)} /> });
  }
  async function undo(revision: number) {
    if (await act(() => undoLast(editKey(info.kind, info.id, "public"), revision), "בוטל.")) onSaved();
  }

  return (
    <section aria-label="פרסום" className="space-y-3 rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200 dark:bg-slate-800/50 dark:ring-slate-700">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 font-bold">
          {p.value ? <Eye className="size-5 text-emerald-700 dark:text-emerald-300" aria-hidden /> : <EyeOff className="size-5 text-rose-700 dark:text-rose-300" aria-hidden />}
          {p.value ? "ציבורי" : "לא ציבורי, רק מנהלי האתר רואים"}
        </p>
        {!asking && <ManageButton onClick={() => setAsking(true)}>{`${verb}...`}</ManageButton>}
      </div>
      {asking && (
        <div className="space-y-3">
          <ul className="list-disc space-y-1 ps-5 text-sm leading-6">
            {p.consequences.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          {p.warning && <p className="rounded-xl bg-amber-100 p-3 text-sm font-semibold text-amber-950 dark:bg-amber-950 dark:text-amber-100">{p.warning}</p>}
          <div className="flex flex-wrap gap-2">
            <ManageButton look="solid" disabled={busy} onClick={change} data-autofocus>
              {busy ? "שומר..." : `${p.value ? "הסתרת" : "פרסום"} ${{ track: "המסלול", module: "המודול", lesson: "השיעור", article: "המאמר", course: "הקורס", sim: "הסימולטור", site: "", banner: "" }[info.kind]}`}
            </ManageButton>
            <ManageButton onClick={() => setAsking(false)}>לא עכשיו</ManageButton>
          </div>
        </div>
      )}
      <StatusLine message={message} />
    </section>
  );
}

function Undo({ onUndo }: { onUndo: () => void }) {
  return (
    <button type="button" onClick={onUndo} className="min-h-11 px-2 text-violet-800 underline dark:text-violet-200">
      ביטול
    </button>
  );
}

const LONG = ["description", "summary", "text"];
const start = (f: FieldInfo) => f.draft ?? f.value;

function Fields({ info, onDirty, onSaved }: { info: ItemInfo; onDirty: (dirty: boolean) => void; onSaved: () => void }) {
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [picking, setPicking] = useState<string | null>(null);
  const { busy, message, setMessage, act } = useAction();
  const valueOf = (f: FieldInfo) => typed[f.field] ?? start(f);
  const changed = info.fields.filter((f) => valueOf(f) !== start(f));
  // a draft that was not touched can also go on the site as it is
  const toPublish = info.fields.filter((f) => valueOf(f) !== f.value);
  const dirty = changed.length > 0;
  useEffect(() => onDirty(dirty), [dirty, onDirty]);

  const key = (f: FieldInfo) => editKey(info.kind, info.id, f.field);
  const set = (field: string, value: string) => {
    setTyped((t) => ({ ...t, [field]: value }));
    setMessage(null);
  };

  async function save(mode: "publish" | "draft") {
    const list = mode === "publish" ? toPublish : changed;
    const saved: { key: string; revision: number }[] = [];
    for (const f of list) {
      const r = await act(() => saveField({ key: key(f), value: valueOf(f), revision: f.revision, mode }), () => null);
      if (!r) {
        if (saved.length) onSaved();
        return;
      }
      saved.push({ key: key(f), revision: r.revision });
      setTyped((t) => Object.fromEntries(Object.entries(t).filter(([k]) => k !== f.field)));
    }
    onSaved();
    if (mode === "draft") return setMessage({ text: "נשמר כטיוטה. באתר עוד לא השתנה דבר." });
    setMessage({
      text: info.publicity && !info.publicity.value ? "נשמר. מבקרים עדיין לא רואים את העמוד." : "נשמר. האתר מעודכן.",
      action: <Undo onUndo={() => undo(saved)} />,
    });
  }

  async function undo(saved: { key: string; revision: number }[]) {
    for (const s of saved) if (!(await act(() => undoLast(s.key, s.revision), "בוטל."))) break;
    onSaved();
  }
  async function drop(f: FieldInfo, what: "discard" | "reset") {
    const done = await act(() => dropEdit(key(f), what, f.revision), what === "discard" ? "הטיוטה נמחקה." : "חזרנו לנוסח המקורי.");
    if (!done) return;
    setTyped((t) => Object.fromEntries(Object.entries(t).filter(([k]) => k !== f.field)));
    onSaved();
  }

  if (!info.fields.length) return null;
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (toPublish.length && !busy) void save("publish");
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) e.currentTarget.requestSubmit();
      }}
    >
      {info.fields.map((f) => {
        const name = info.kind === "site" ? info.title : f.label;
        const props = {
          id: `field-${f.field}`,
          value: valueOf(f),
          onChange: (e: { target: { value: string } }) => set(f.field, e.target.value),
          className: manageField,
        };
        return (
          <div key={f.field} className="space-y-1.5">
            <label htmlFor={props.id} className="flex flex-wrap items-center gap-2 text-sm font-bold">
              {name}
              {f.draft !== null && <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs text-violet-900 dark:bg-violet-950 dark:text-violet-200">יש טיוטה שעוד לא באתר</span>}
            </label>
            {f.field === "image" ? (
              <div className="flex flex-wrap items-center gap-3">
                {valueOf(f) && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={valueOf(f)} alt="" className="aspect-[3/2] w-36 rounded-xl object-cover ring-1 ring-slate-200 dark:ring-slate-700" />
                )}
                <button type="button" id={props.id} className={manageButtonClass()} onClick={() => setPicking(f.field)}>
                  {valueOf(f) ? "החלפת התמונה" : "בחירת תמונה"}
                </button>
              </div>
            ) : f.options ? (
              <select {...props}>
                {f.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            ) : LONG.includes(f.field) ? (
              <textarea rows={3} {...props} />
            ) : (
              <input type="text" {...props} />
            )}
            {f.state === "conflict" && (
              <div className="space-y-2 rounded-xl bg-amber-50 p-3 text-sm ring-1 ring-amber-300 dark:bg-amber-950 dark:ring-amber-700">
                <p className="font-semibold">הטקסט השתנה בינתיים גם בקוד האתר. צריך לבחור נוסח.</p>
                <p>הנוסח החדש: {f.base}</p>
                <div className="flex flex-wrap gap-2">
                  <ManageButton disabled={busy} onClick={async () => (await act(() => keepMine(key(f), f.revision), "הנוסח שלך נשאר באתר.")) && onSaved()}>
                    להשאיר את שלי
                  </ManageButton>
                  <ManageButton disabled={busy} onClick={() => drop(f, "reset")}>
                    לעבור לנוסח החדש
                  </ManageButton>
                </div>
              </div>
            )}
            <div className="flex flex-wrap gap-x-2">
              {f.draft !== null && (
                <ManageButton look="quiet" className="px-2!" disabled={busy} onClick={() => drop(f, "discard")}>
                  מחיקת הטיוטה
                </ManageButton>
              )}
              {f.state === "active" && (
                <ManageButton look="quiet" className="px-2!" disabled={busy} onClick={() => drop(f, "reset")}>
                  חזרה לנוסח המקורי
                </ManageButton>
              )}
            </div>
          </div>
        );
      })}
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className={manageButtonClass("solid")} disabled={busy || !toPublish.length}>
          {busy ? "שומר..." : "שמירה באתר"}
        </button>
        <ManageButton disabled={busy || !dirty} onClick={() => save("draft")}>
          שמירה כטיוטה
        </ManageButton>
      </div>
      <StatusLine message={message ?? (dirty ? { text: "יש שינויים שלא נשמרו" } : null)} />
      {picking && (
        <MediaPicker
          only="image"
          onClose={() => setPicking(null)}
          onPick={(m) => {
            set(picking, m.src);
            setPicking(null);
          }}
        />
      )}
    </form>
  );
}

function Order({ info, onDirty, onSaved }: { info: ItemInfo; onDirty: (dirty: boolean) => void; onSaved: () => void }) {
  const o = info.order!;
  /** The order on the screen, once something was moved. */
  const [moved, setItems] = useState<typeof o.items | null>(null);
  const items = moved ?? o.items;
  const [dragged, setDragged] = useState<number | null>(null);
  const [said, setSaid] = useState("");
  const { busy, message, setMessage, act } = useAction();
  const dirty = items.some((i, n) => i.slug !== o.items[n]?.slug);
  useEffect(() => onDirty(dirty), [dirty, onDirty]);

  const key = editKey(info.kind, info.id, "order");
  async function save() {
    const done = await act(() => saveField({ key, value: items.map((i) => i.slug), revision: o.revision, mode: "publish" }), () => null);
    if (!done) return;
    onSaved();
    setMessage({ text: "הסדר נשמר.", action: <Undo onUndo={() => undo(done.revision)} /> });
  }
  async function undo(revision: number) {
    if (!(await act(() => undoLast(key, revision), "בוטל."))) return;
    setItems(null);
    onSaved();
  }

  function move(from: number, to: number) {
    if (to < 0 || to >= items.length || from === to) return;
    const next = [...items];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item!);
    setItems(next);
    setSaid(`${item!.title}: מקום ${to + 1} מתוך ${items.length}`);
  }

  return (
    <details className="rounded-2xl ring-1 ring-slate-200 dark:ring-slate-700">
      <summary className="flex min-h-12 cursor-pointer items-center px-4 font-bold">{o.label}</summary>
      <ol className="divide-y divide-slate-200 px-2 dark:divide-slate-700">
        {items.map((item, i) => (
          <li
            key={item.slug}
            draggable
            onDragStart={() => setDragged(i)}
            onDragEnd={() => setDragged(null)}
            onDragOver={(e) => {
              e.preventDefault();
              if (dragged !== null && dragged !== i) {
                move(dragged, i);
                setDragged(i);
              }
            }}
            className={cn("flex items-center gap-1 bg-white dark:bg-slate-900", dragged === i && "opacity-60")}
          >
            <GripVertical className="hidden size-4 shrink-0 cursor-grab text-slate-500 sm:block" aria-hidden />
            <select aria-label={`מקום: ${item.title}`} value={i} onChange={(e) => move(i, Number(e.target.value))} className="h-11 rounded-lg bg-transparent px-1 text-sm font-semibold dark:bg-slate-900">
              {items.map((_, n) => (
                <option key={n} value={n}>
                  {n + 1}
                </option>
              ))}
            </select>
            <span className="min-w-0 flex-1 px-2 text-sm font-semibold">
              {item.title}
            </span>
            <button type="button" className={iconButtonClass} disabled={i === 0} aria-label={`הזזה למעלה: ${item.title}`} onClick={() => move(i, i - 1)}>
              <ArrowUp className="size-4" aria-hidden />
            </button>
            <button type="button" className={iconButtonClass} disabled={i === items.length - 1} aria-label={`הזזה למטה: ${item.title}`} onClick={() => move(i, i + 1)}>
              <ArrowDown className="size-4" aria-hidden />
            </button>
          </li>
        ))}
      </ol>
      <p aria-live="polite" className="sr-only">
        {said}
      </p>
      <div className="flex flex-wrap items-center gap-3 p-4">
        <ManageButton
          look="solid"
          disabled={!dirty || busy}
          onClick={save}
        >
          שמירת הסדר
        </ManageButton>
        <StatusLine message={message} />
      </div>
    </details>
  );
}

function Extras({ info, onClose }: { info: ItemInfo; onClose: () => void }) {
  const router = useRouter();
  const [sure, setSure] = useState(false);
  const { busy, message, act } = useAction();
  const link = manageButtonClass("quiet", "px-2!");
  return (
    <div className="flex flex-wrap items-center gap-x-3 border-t border-slate-200 pt-3 dark:border-slate-700">
      {info.editorHref && (
        <Link href={info.editorHref} className={link} onClick={onClose}>
          <FileText className="size-4" aria-hidden />
          עריכת התוכן
        </Link>
      )}
      <Link href={`/admin/history?item=${encodeURIComponent(`${info.kind}:${info.id}`)}`} className={link} onClick={onClose}>
        <History className="size-4" aria-hidden />
        היסטוריה
      </Link>
      {info.removable &&
        (sure ? (
          <ManageButton
            disabled={busy}
            onClick={async () => {
              if (await act(() => removeArticle(info.id), "המאמר נמחק.")) router.push("/articles");
            }}
          >
            כן, למחוק את המאמר
          </ManageButton>
        ) : (
          <ManageButton look="quiet" className="px-2!" onClick={() => setSure(true)}>
            מחיקת המאמר
          </ManageButton>
        ))}
      <StatusLine message={message} />
    </div>
  );
}
