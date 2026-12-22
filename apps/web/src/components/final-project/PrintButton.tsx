"use client";

import { buttonClass } from "@electricademy/ui";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className={buttonClass("primary")}>
      הדפסה או שמירה כ-PDF
    </button>
  );
}
