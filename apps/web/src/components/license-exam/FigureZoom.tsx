"use client";

import { useRef } from "react";
import { X, ZoomIn } from "lucide-react";
import type { ClientFigure } from "@/lib/licenseExam";
import { Figure } from "./Question";

/** A question's drawing that opens over the whole window, at full size and scrollable: small labels are unreadable on a phone. */
export function FigureZoom({ figure }: { figure: ClientFigure }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" onClick={() => ref.current?.showModal()} aria-haspopup="dialog" className="group relative block max-w-full cursor-zoom-in rounded-lg">
        <Figure figure={figure} />
        <span className="mt-1.5 flex items-center gap-1.5 text-sm font-semibold text-brand-700 group-hover:underline dark:text-brand-300">
          <ZoomIn className="size-4" aria-hidden /> הגדלת השרטוט
        </span>
      </button>
      <dialog
        ref={ref}
        aria-label="השרטוט בגודל מלא"
        // the exam's shortcuts must not change the answer behind the drawing
        onKeyDown={(e) => e.stopPropagation()}
        className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-white"
      >
        {/* left to right, so that the scroll starts at the drawing's left edge in every browser */}
        <div dir="ltr" tabIndex={0} role="region" aria-label="שרטוט, אפשר לגלול" className="grid size-full overflow-auto p-4 pt-18">
          {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP crops, served as-is */}
          <img src={figure.src} alt={figure.alt} width={figure.w} height={figure.h} loading="lazy" className="m-auto h-auto max-w-none" style={{ width: figure.w }} />
        </div>
        <button type="button" autoFocus onClick={() => ref.current?.close()} className="absolute start-3 top-3 flex min-h-11 items-center gap-2 rounded-xl bg-slate-950 px-4 font-bold text-white">
          <X className="size-5" aria-hidden /> סגירה
        </button>
      </dialog>
    </>
  );
}
