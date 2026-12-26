"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Modal } from "@/components/Modal";
import { deleteMedia, describeMedia, getMediaUsage } from "@/lib/edits/actions";
import type { MediaItem } from "@/lib/media";
import { MediaLibrary, MediaThumb, type Picked } from "./MediaLibrary";
import { call, ManageButton, manageButtonClass, manageField, StatusLine, useAction } from "./ui";
import { sizeText } from "./upload";

/** The media library's own page: the files, and what can be done with each. */
export function MediaManager() {
  const [open, setOpen] = useState<Picked | null>(null);
  const [dirty, setDirty] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [turn, setTurn] = useState(0);
  return (
    <>
      <MediaLibrary turn={turn} onOpen={setOpen} />
      {open && (
        <Modal title={open.name} size="lg" className="max-h-[92dvh]" onClose={() => {
            if (dirty && !leaving) return setLeaving(true);
            setOpen(null);
            setDirty(false);
            setLeaving(false);
          }}>
          <div className="space-y-4 overflow-y-auto px-5 pb-5">
            {leaving && dirty && <StatusLine message={{ text: "השינויים עוד לא נשמרו. סגירה נוספת תבטל אותם.", error: true }} />}
            {open.kind === "video" ? <video src={open.src} controls preload="metadata" className="max-h-72 w-full rounded-xl" /> : <MediaThumb kind={open.kind} src={open.src} className="h-64 w-full rounded-xl" />}
            <CopyAddress src={open.src} />
            {open.item ? (
              <Details
                key={open.item.id}
                item={open.item}
                onDirty={setDirty}
                onChanged={() => setTurn((t) => t + 1)}
                onDeleted={() => {
                  setOpen(null);
                  setTurn((t) => t + 1);
                }}
              />
            ) : (
              <>
                {open.alt && <p>{open.alt}</p>}
                <p>תמונה שמגיעה עם קוד האתר. אפשר להשתמש בה בכל עמוד, ואי אפשר למחוק אותה מכאן.</p>
              </>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}

function CopyAddress({ src }: { src: string }) {
  const [said, setSaid] = useState("");
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ManageButton
        onClick={async () => {
          const address = new URL(src, window.location.origin).href;
          await navigator.clipboard.writeText(address).then(
            () => setSaid("הכתובת הועתקה"),
            () => setSaid(address),
          );
        }}
      >
        העתקת כתובת
      </ManageButton>
      <a href={src} target="_blank" rel="noopener" className={manageButtonClass("quiet")}>
        פתיחה בלשונית חדשה
      </a>
      <StatusLine message={said ? { text: said } : null} />
    </div>
  );
}

function Details({ item, onDirty, onChanged, onDeleted }: { item: MediaItem; onDirty: (dirty: boolean) => void; onChanged: () => void; onDeleted: () => void }) {
  const [name, setName] = useState(item.name);
  const [alt, setAlt] = useState(item.alt);
  const [used, setUsed] = useState<{ title: string; href: string }[] | null>(null);
  const [sure, setSure] = useState(false);
  const { busy, message, act } = useAction();
  const [stored, setStored] = useState({ name: item.name, alt: item.alt });
  const dirty = name !== stored.name || alt !== stored.alt;
  useEffect(() => onDirty(dirty), [dirty, onDirty]);
  useEffect(() => {
    let here = true;
    void call(() => getMediaUsage(item.id)).then((r) => here && r.ok && setUsed(r.used));
    return () => {
      here = false;
    };
  }, [item.id]);

  return (
    <>
      <p className="text-sm text-slate-600 dark:text-slate-400">
        <bdi>{sizeText(item.size)}</bdi>
        {item.width && item.height && (
          <>
            {" · "}
            <bdi>
              {item.width}×{item.height}
            </bdi>
          </>
        )}
      </p>
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await act(() => describeMedia(item.id, name, alt), "נשמר.")) {
            setStored({ name, alt });
            onChanged();
          }
        }}
      >
        <label className="block space-y-1.5 text-sm font-bold">
          שם
          <input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} className={manageField} />
        </label>
        <label className="block space-y-1.5 text-sm font-bold">
          תיאור
          <input value={alt} maxLength={500} onChange={(e) => setAlt(e.target.value)} className={manageField} />
          <span className="block font-normal text-slate-600 dark:text-slate-400">יוצע בכל פעם שמוסיפים את הקובץ לעמוד. עמודים שכבר מציגים אותו לא משתנים.</span>
        </label>
        <button type="submit" disabled={busy || !name.trim()} className={manageButtonClass("solid")}>
          שמירה
        </button>
      </form>
      <section aria-label="שימוש">
        {used === null ? (
          <p>בודק איפה הקובץ מופיע...</p>
        ) : used.length === 0 ? (
          <p>הקובץ לא מופיע באף עמוד.</p>
        ) : (
          <>
            <p className="font-bold">{used.length === 1 ? "בשימוש בעמוד אחד" : `בשימוש ב-${used.length} עמודים`}</p>
            <ul className="list-disc ps-5">
              {used.map((u) => (
                <li key={u.href}>
                  <Link href={u.href} className="inline-block py-1.5 underline underline-offset-4">
                    {u.title}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
      <div className="flex flex-wrap items-center gap-2">
        {sure ? (
          <>
            <span className="text-sm font-bold">למחוק לתמיד? אי אפשר לבטל.</span>
            <ManageButton look="solid" disabled={busy} onClick={async () => ((await act(() => deleteMedia(item.id), "נמחק")) ? onDeleted() : setSure(false))}>
              כן, למחוק
            </ManageButton>
            <ManageButton onClick={() => setSure(false)}>לא</ManageButton>
          </>
        ) : (
          used?.length === 0 && <ManageButton onClick={() => setSure(true)}>מחיקה</ManageButton>
        )}
        {used && used.length > 0 && <span className="text-sm">כדי למחוק את הקובץ צריך קודם להוציא אותו מהעמודים האלה.</span>}
      </div>
      <StatusLine message={message} />
    </>
  );
}
