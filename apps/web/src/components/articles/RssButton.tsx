"use client";

import { useRef, useState } from "react";
import { Check, Copy, Rss } from "lucide-react";
import { buttonClass } from "@electricademy/ui";
import { Modal } from "@/components/Modal";

const link = "font-semibold text-brand-700 underline underline-offset-4 dark:text-brand-300";
const LABEL = "עדכוני RSS על מאמרים חדשים";

/** Copies the address of the feed and explains what to do with it: the feed itself is a file for programs. */
export function RssButton({ path }: { path: string }) {
  const [address, setAddress] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean | null>(null);
  const field = useRef<HTMLInputElement>(null);

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
      field.current?.select();
    }
  }

  return (
    <>
      <button
        type="button"
        title={LABEL}
        aria-label={LABEL}
        aria-haspopup="dialog"
        onClick={() => {
          const url = window.location.origin + path;
          setCopied(null);
          setAddress(url);
          void copy(url);
        }}
        className="-mx-2.5 grid size-11 place-items-center rounded-xl text-orange-600 transition hover:bg-orange-100 dark:text-orange-400 dark:hover:bg-orange-950"
      >
        <Rss className="size-6" aria-hidden />
      </button>
      {address && (
        <Modal title="לקבל כל מאמר חדש" onClose={() => setAddress(null)}>
          <div className="space-y-4 px-5 pt-1 pb-6">
            <div role="status" className="min-h-6 font-bold">
              {copied && (
                <p className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
                  <Check className="size-5 shrink-0" aria-hidden />
                  הכתובת הועתקה
                </p>
              )}
              {copied === false && <p className="text-amber-800 dark:text-amber-300">הדפדפן לא אפשר להעתיק. הכתובת מסומנת כאן, ואפשר להעתיק אותה ידנית.</p>}
            </div>
            <div className="flex gap-2">
              <input
                ref={field}
                data-autofocus
                readOnly
                dir="ltr"
                value={address}
                aria-label="כתובת ה-RSS"
                onFocus={(e) => e.currentTarget.select()}
                className="min-w-0 flex-1 rounded-xl border border-control bg-slate-50 px-3 py-2 text-sm dark:border-control-dark dark:bg-slate-950"
              />
              <button type="button" aria-label="העתקת הכתובת" title="העתקה" onClick={() => void copy(address)} className={buttonClass("secondary", "w-11 shrink-0 px-0!")}>
                <Copy className="size-5" aria-hidden />
              </button>
            </div>
            <p className="leading-7">RSS הוא דרך לעקוב אחרי אתר בלי להירשם ובלי למסור מייל. אפליקציה שנקראת קורא RSS בודקת את הכתובת הזאת ומציגה כל מאמר חדש.</p>
            <ol className="list-decimal space-y-2 ps-5 leading-7">
              <li>
                פותחים קורא RSS, למשל{" "}
                <a href="https://feedly.com" target="_blank" rel="noopener" className={link}>
                  Feedly
                </a>{" "}
                או{" "}
                <a href="https://www.inoreader.com" target="_blank" rel="noopener" className={link}>
                  Inoreader
                </a>
                .
              </li>
              <li>מוסיפים בו מקור חדש ומדביקים את הכתובת.</li>
              <li>זהו. מאמרים חדשים יופיעו שם מעצמם.</li>
            </ol>
          </div>
        </Modal>
      )}
    </>
  );
}
