"use client";

import { useRef, useState } from "react";
import { Flag } from "lucide-react";
import { cn } from "@electricademy/ui";
import { Modal } from "@/components/Modal";
import { ReportForm } from "./ReportForm";

/** "דיווח על טעות", where the content is one of several on the page: a question, a screen of a course. */
export function ReportButton({ about, spot, className }: { about: string; /** Read at the press: the learner moves on while the button stays. */ spot?: () => string | undefined; className?: string }) {
  const [open, setOpen] = useState<{ spot?: string } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={button}
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen({ spot: spot?.() })}
        className={cn("inline-flex min-h-11 cursor-pointer md:min-h-8 items-center gap-1 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300", className)}
      >
        <Flag className="size-3.5" aria-hidden />
        דיווח על טעות
      </button>
      {open && <ReportDialog about={about} marked={open} returnFocus={button} onClose={() => setOpen(null)} />}
    </>
  );
}

export function ReportDialog({ onClose, returnFocus, ...form }: React.ComponentProps<typeof ReportForm> & { onClose: () => void; returnFocus?: React.RefObject<HTMLElement | null> }) {
  return (
    <Modal title="מה לא בסדר כאן?" size="lg" returnFocus={returnFocus} onClose={onClose}>
      <div className="max-h-[80dvh] overflow-y-auto overscroll-contain px-5 pt-1 pb-5">
        <ReportForm {...form} onClose={onClose} />
      </div>
    </Modal>
  );
}
