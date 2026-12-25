"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Eye, LayoutDashboard, LogOut, MessageSquarePlus, Pencil, Wrench } from "lucide-react";
import { Modal } from "@/components/Modal";
import { signOutAction } from "@/lib/actions";
import { setEditing, setViewMode } from "@/lib/edits/actions";
import { VIEW_MODES, type ViewMode } from "@/lib/manageMode";
import { NoteDialog } from "./NoteDialog";
import { TextBar, useUnsavedWarning } from "./TextBar";
import { ManageButton, manageButtonClass } from "./ui";

const row = "flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-start font-semibold hover:bg-violet-50 dark:hover:bg-violet-950";
const icon = "size-5 shrink-0 text-violet-700 dark:text-violet-300";

/** The manager's menu, in the site's header. */
export function ManageMenu({ editing, attention }: { editing: boolean; attention: number }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [noting, setNoting] = useState(false);
  const [busy, start] = useTransition();
  const close = () => setOpen(false);
  const run = (action: () => Promise<void>) =>
    start(async () => {
      await action();
      close();
    });
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={manageButtonClass("outline", "max-[374px]:w-11 max-[374px]:px-0! px-3!")}
      >
        <Wrench className="size-5 md:max-2xl:hidden" aria-hidden />
        <span className="max-[374px]:sr-only">ניהול</span>
        {attention > 0 && <span className="size-2.5 shrink-0 rounded-full bg-rose-600" title="יש דברים שמחכים לך" />}
      </button>
      {open && (
        <Modal title="ניהול האתר" onClose={close}>
          <ul className="space-y-1 px-3 pb-4" aria-busy={busy}>
            <li>
              <button type="button" data-autofocus className={row} disabled={busy} onClick={() => run(() => setEditing(!editing))}>
                <Pencil className={icon} aria-hidden />
                {editing ? "סיום העריכה" : "עריכת האתר"}
              </button>
            </li>
            <li>
              <button
                type="button"
                className={row}
                onClick={() => {
                  close();
                  setNoting(true);
                }}
              >
                <MessageSquarePlus className={icon} aria-hidden />
                הערה ל-Claude על העמוד הזה
              </button>
            </li>
            <li>
              <Link href="/admin" className={row} onClick={close}>
                <LayoutDashboard className={icon} aria-hidden />
                מרכז הניהול
                {attention > 0 && <span className="ms-auto rounded-full bg-rose-100 px-2.5 py-0.5 text-xs text-rose-800 dark:bg-rose-950 dark:text-rose-200">{attention} מחכים</span>}
              </Link>
            </li>
            <li className="py-2">
              <p id="view-as" className="flex items-center gap-3 px-3 pb-2 font-semibold">
                <Eye className={icon} aria-hidden />
                איך האתר נראה למבקר
              </p>
              <div role="group" aria-labelledby="view-as" className="flex flex-wrap gap-2 px-3">
                {(Object.keys(VIEW_MODES) as ViewMode[]).map((mode) => (
                  <ManageButton key={mode} className="px-3!" disabled={busy} onClick={() => run(() => setViewMode(mode))}>
                    {VIEW_MODES[mode]}
                  </ManageButton>
                ))}
              </div>
            </li>
            <li>
              <form action={signOutAction}>
                <button className={row}>
                  <LogOut className={icon} aria-hidden />
                  יציאה מהחשבון
                </button>
              </form>
            </li>
          </ul>
        </Modal>
      )}
      {noting && <NoteDialog path={pathname} excerpt={null} onClose={() => setNoting(false)} />}
    </>
  );
}

/** What says which mode the manager is in, and the way out of it. */
export function ManageBar({ editing, view }: { editing: boolean; view: ViewMode | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const inEditor = useSearchParams().get("edit") === "1";
  const [busy, start] = useTransition();
  // also where there is no bar for them, as in the visual editor
  useUnsavedWarning();
  const bar =
    "fixed inset-x-0 bottom-0 z-[35] flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-violet-300 bg-white px-3 py-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] text-sm font-bold shadow-lg md:inset-x-auto md:bottom-4 md:start-1/2 md:translate-x-1/2 md:rounded-full md:border md:py-1.5 md:ps-5 md:pe-2 dark:border-violet-700 dark:bg-slate-900";
  if (view) {
    return (
      <div role="region" aria-label="תצוגת מבקר" data-edit-bar className={bar}>
        <span>כך רואה את האתר מבקר: {VIEW_MODES[view]}. שום דבר לא נשמר.</span>
        <ManageButton look="solid" disabled={busy} onClick={() => start(() => setViewMode(null))}>
          חזרה לניהול
        </ManageButton>
      </div>
    );
  }
  // the visual editor has a bar of its own
  if (inEditor) return null;
  const idle = !editing || pathname.startsWith("/admin") ? null : (
    <div role="region" aria-label="מצב עריכה" data-edit-bar className={bar}>
      <span className="text-violet-800 dark:text-violet-200">מצב עריכה</span>
      <ManageButton look="quiet" className="px-2!" disabled={busy} onClick={() => start(() => setViewMode("anonymous"))}>
        תצוגת מבקר
      </ManageButton>
      <ManageButton
        look="solid"
        disabled={busy}
        onClick={() =>
          start(async () => {
            await setEditing(false);
            router.refresh();
          })
        }
      >
        סיום
      </ManageButton>
    </div>
  );
  return <TextBar pathname={pathname} idle={idle} />;
}
