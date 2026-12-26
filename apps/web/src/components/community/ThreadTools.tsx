"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, FolderInput, MessageSquarePlus, Pencil } from "lucide-react";
import { Button, cn } from "@electricademy/ui";
import { markRead, setFollowing } from "@/lib/community/actions";
import { changeTag, changeTitle } from "@/lib/community/manage";
import { COMMUNITY_TAGS } from "@/lib/labels";
import { manageButtonClass } from "@/components/manage/styles";
import { refreshBell } from "./Bell";
import { askComposer } from "./events";
import { chosen, ErrorLine, noWhy, WhyFields, type Why } from "./parts";
import { field, manageAction, quietButton } from "./styles";
import { useAct } from "./useAct";

export function FollowButton({ threadId, on }: { threadId: number; on: boolean }) {
  const { busy, act } = useAct();
  const Icon = on ? BellOff : Bell;
  return (
    <button type="button" disabled={busy} className={quietButton} onClick={() => act(() => setFollowing(threadId, !on))}>
      <Icon className="size-4 shrink-0" aria-hidden />
      {on ? "הפסקת המעקב" : "מעקב אחרי הדיון"}
    </button>
  );
}

export function WriteButton({ small = false }: { small?: boolean }) {
  if (small)
    return (
      <button type="button" className={cn(quietButton, "lg:hidden")} onClick={() => askComposer({ type: "focus" })}>
        <MessageSquarePlus className="size-4" aria-hidden />
        כתיבת תגובה
      </button>
    );
  return (
    <Button className="w-full" onClick={() => askComposer({ type: "focus" })}>
      <MessageSquarePlus className="size-4" aria-hidden />
      כתיבת תגובה
    </Button>
  );
}

/** The reader has seen the discussion up to this message. */
export function MarkRead({ threadId, lastId }: { threadId: number; lastId: number }) {
  useEffect(() => {
    void markRead(threadId, lastId)
      .then(refreshBell)
      .catch(() => {});
  }, [threadId, lastId]);
  return null;
}

/** The title and the topic, which a manager changes where they stand. */
export function TitleTools({ threadId, title, tag, mine }: { threadId: number; title: string; tag: string; mine: boolean }) {
  const [open, setOpen] = useState<"title" | "tag" | null>(null);
  const [text, setText] = useState(title);
  const [why, setWhy] = useState<Why>(noWhy);
  const { busy, error, act } = useAct();
  const ready = !busy && text.trim() !== title && (mine || why.reason !== null);
  const save = async () => ready && (await act(() => changeTitle(threadId, text, mine ? undefined : chosen(why)))) && setOpen(null);
  return (
    <div className="mb-3">
      <div className="-ms-2.5 flex flex-wrap">
        <button type="button" className={manageAction} aria-expanded={open === "title"} onClick={() => (setText(title), setOpen(open === "title" ? null : "title"))}>
          <Pencil className="size-4" aria-hidden />
          שינוי הכותרת
        </button>
        <button type="button" className={manageAction} aria-expanded={open === "tag"} onClick={() => setOpen(open === "tag" ? null : "tag")}>
          <FolderInput className="size-4" aria-hidden />
          העברה לנושא אחר
        </button>
      </div>
      {open && (
        <div className="space-y-2 rounded-xl bg-violet-50 p-3 text-sm ring-1 ring-violet-200 dark:bg-violet-950/60 dark:ring-violet-800">
          {open === "title" ? (
            <div className="space-y-3">
              <input
                aria-label="כותרת הדיון"
                maxLength={200}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void save();
                  if (e.key === "Escape") setOpen(null);
                }}
                className={cn(field, "w-full")}
              />
              {!mine && <WhyFields forEdit value={why} onChange={setWhy} />}
              <button type="button" disabled={!ready} className={manageButtonClass("solid")} onClick={save}>
                שמירה
              </button>
              <button type="button" className={manageButtonClass("quiet")} onClick={() => setOpen(null)}>
                ביטול
              </button>
            </div>
          ) : (
            <label className="flex flex-wrap items-center gap-2">
              <span className="font-bold">הנושא החדש:</span>
              <select disabled={busy} value={tag} onChange={async (e) => (await act(() => changeTag(threadId, e.target.value))) && setOpen(null)} className={field}>
                {Object.entries(COMMUNITY_TAGS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          )}
          {!mine && <p>ליד הכותרת יופיע לכולם שמנהל האתר שינה אותה, והכותב יקבל התראה.</p>}
          <ErrorLine error={error} />
        </div>
      )}
    </div>
  );
}
