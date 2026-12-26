"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { Plus, X } from "lucide-react";
import { Badge } from "@electricademy/ui";
import { Modal } from "@/components/Modal";
import { saveField, undoLast } from "@/lib/edits/actions";
import { editKey, PRICE_TAG } from "@/lib/edits/keys";
import { notify } from "./inlineStore";
import { ManageButton, manageField, StatusLine, useAction } from "./ui";

interface TagEditorProps {
  kind: "track" | "article" | "course" | "sim";
  id: string;
  title: string;
  tags: string[];
  price: { text: string; tone: "pro" | "success" } | null;
  /** null: who may enter is not set here. */
  tier: "free" | "pro" | null;
  revision: number;
  tierRevision: number;
  /** Tags of other items, to choose from. */
  known: string[];
}

const KINDS = { track: "המסלול", article: "המאמר", course: "הקורס", sim: "הסימולטור" };

export function TagEditor({ kind, id, title, tags, price, tier, revision, tierRevision, known }: TagEditorProps) {
  const [open, setOpen] = useState<"add" | "price" | "tier" | null>(null);
  const [typed, setTyped] = useState("");
  const { busy, message, setMessage, act } = useAction();
  const what = KINDS[kind];
  const show = (next: typeof open) => {
    setMessage(null);
    setOpen(next);
  };
  const shown = tags.filter((t) => t !== PRICE_TAG || price);

  async function save(field: "tags" | "tier", value: unknown, text: string) {
    const key = editKey(kind, id, field);
    const r = await act(() => saveField({ key, value, revision: field === "tags" ? revision : tierRevision, mode: "publish" }), () => null);
    if (!r) return false;
    setOpen(null);
    setTyped("");
    notify({ text, undo: () => undoLast(key, r.revision) });
    return true;
  }
  const without = (tag: string) => tags.filter((t) => t !== tag);
  const add = (tag: string) => save("tags", [...tags, tag], `התגית "${tag}" נוספה.`);

  async function remove(tag: string) {
    // Pro also says who may enter, so what is meant has to be asked
    if (tag === PRICE_TAG && price?.tone === "pro") return show("price");
    const name = tag === PRICE_TAG ? price!.text : tag;
    await save("tags", without(tag), `התגית "${name}" נמחקה.${tag === PRICE_TAG ? " הגישה לא השתנתה." : ""}`);
  }

  const openToAll = () => save("tier", "free", `הכניסה ל${what.slice(1)} היא עכשיו בחינם, בלי מנוי.`);
  const lock = () => save("tier", "pro", `הכניסה ל${what.slice(1)} היא עכשיו למנויי Pro בלבד.`);
  return (
    <>
      {shown.map((t) => {
        const name = t === PRICE_TAG ? price!.text : t;
        return (
          <Badge key={t} tone={t === PRICE_TAG ? price!.tone : undefined}>
            {name}
            <button type="button" data-tag-tool disabled={busy} aria-label={`מחיקת התגית ${name}: ${title}`} title="מחיקת התגית" onClick={() => remove(t)} className="relative z-[2] -my-1 ms-0.5 -me-1.5 inline-flex size-6 items-center justify-center rounded-full hover:bg-black/10 dark:hover:bg-white/20">
              <X className="size-3" aria-hidden />
            </button>
          </Badge>
        );
      })}
      <button type="button" data-tag-tool aria-label={`הוספת תגית: ${title}`} title="הוספת תגית" onClick={() => show("add")} className="relative z-[2] inline-flex size-6 items-center justify-center rounded-full text-violet-700 hover:bg-violet-500/20 dark:text-violet-200 [.on-dark_&]:text-violet-200 [.on-image_&]:bg-slate-950/60 [.on-image_&]:text-white [.on-image_&]:hover:bg-white [.on-image_&]:hover:text-violet-700 lg:[.reading-header_&]:text-violet-200">
        <Plus className="size-3.5" aria-hidden />
      </button>
      {!open && message && createPortal(<Modal title="התגית לא נשמרה" onClose={() => setMessage(null)}><p role="alert" className="px-5 pb-5">{message.text}</p></Modal>, document.body)}
      {open === "price" &&
        createPortal(
          <Modal title={`להסיר את ${price!.text}?`} onClose={() => show(null)}>
            <div className="space-y-4 px-5 pb-5 leading-7">
              <p className="font-bold">{title}</p>
              {tier ? (
                <p>התגית מסמנת מי יכול להיכנס. אפשר להסיר רק את הסימון, ו{what} יישאר פתוח למנויי Pro בלבד, או לפתוח אותו לכל מי שנכנס לאתר.</p>
              ) : (
                <p>רק הסימון יוסר. {what} יישאר למנויים בלבד, ומבקרים יגלו את זה כשינסו להיכנס.</p>
              )}
              <div className="flex flex-wrap gap-2">
                <ManageButton look="solid" disabled={busy} onClick={() => save("tags", without(PRICE_TAG), `התגית הוסרה. ${what} עדיין למנויים בלבד.`)}>
                  הסרת הסימון בלבד
                </ManageButton>
                {tier && (
                  <ManageButton disabled={busy} onClick={openToAll}>
                    פתיחה לכולם בחינם
                  </ManageButton>
                )}
                <ManageButton look="quiet" data-autofocus onClick={() => show(null)}>
                  ביטול
                </ManageButton>
              </div>
              <StatusLine message={message} />
            </div>
          </Modal>,
          document.body,
        )}
      {open === "tier" &&
        createPortal(
          <Modal title={tier === "pro" ? "לפתוח לכולם בחינם?" : "לנעול למנויי Pro?"} onClose={() => show(null)}>
            <div className="space-y-4 px-5 pb-5 leading-7">
              <p className="font-bold">{title}</p>
              <p>
                {tier === "pro"
                  ? "כל מי שנכנס לאתר יוכל להשתמש בכל מה שכבר פורסם כאן, בלי מנוי."
                  : "מי שאין לו מנוי Pro לא יוכל להיכנס יותר, גם אם כבר התחיל."}
              </p>
              <div className="flex flex-wrap gap-2">
                <ManageButton look="solid" disabled={busy} onClick={tier === "pro" ? openToAll : lock}>
                  {tier === "pro" ? "פתיחה לכולם בחינם" : "נעילה למנויי Pro"}
                </ManageButton>
                <ManageButton data-autofocus onClick={() => show(null)}>
                  לא לשנות
                </ManageButton>
              </div>
              <StatusLine message={message} />
            </div>
          </Modal>,
          document.body,
        )}
      {open === "add" &&
        createPortal(
          <Modal title="הוספת תגית" onClose={() => show(null)}>
            <form
              className="space-y-4 px-5 pb-5"
              onSubmit={(e) => {
                e.preventDefault();
                if (typed.trim() && !busy) void add(typed.trim());
              }}
            >
              <label className="block space-y-1.5 text-sm font-bold">
                {title}
                <span className="flex gap-2">
                  <input data-autofocus value={typed} maxLength={30} placeholder="תגית חדשה" onChange={(e) => setTyped(e.target.value)} className={manageField} />
                  <ManageButton look="solid" type="submit" disabled={busy || !typed.trim()}>
                    הוספה
                  </ManageButton>
                </span>
              </label>
              {known.length > 0 && (
                <div className="flex flex-wrap gap-2" role="group" aria-label="תגיות שכבר באתר">
                  {known.map((t) => (
                    <ManageButton key={t} className="px-3!" disabled={busy} onClick={() => add(t)}>
                      {t}
                    </ManageButton>
                  ))}
                </div>
              )}
              {price && (tier || !tags.includes(PRICE_TAG)) && (
                <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700">
                  <p className="text-sm font-bold">מי יכול להיכנס: {price.tone === "pro" ? "מנויי Pro בלבד" : "כולם, בחינם"}</p>
                  <div className="flex flex-wrap gap-2">
                    {!tags.includes(PRICE_TAG) && (
                      <ManageButton disabled={busy} onClick={() => save("tags", [PRICE_TAG, ...tags], `התגית "${price.text}" חזרה.`)}>
                        הצגת התגית {price.text}
                      </ManageButton>
                    )}
                    {tier && (
                      <ManageButton disabled={busy} onClick={() => show("tier")}>
                        {tier === "pro" ? "פתיחה לכולם בחינם..." : "נעילה למנויי Pro..."}
                      </ManageButton>
                    )}
                  </div>
                </div>
              )}
              <StatusLine message={message} />
            </form>
          </Modal>,
          document.body,
        )}
    </>
  );
}
