"use client";

import { CheckCircle2 } from "lucide-react";
import { useFormStatus } from "react-dom";
import { cn } from "@electricademy/ui";
import { quietButton } from "@/components/community/styles";

/** Sends the form around it: marks the answer that helped, or takes the mark off. */
export function HelpedButton({ helped, manages, author }: { helped: boolean; manages: boolean; author: string }) {
  const { pending } = useFormStatus();
  const text = helped ? "ביטול הסימון" : manages ? "סימון כתשובה שעזרה" : "זה עזר לי";
  return (
    <button aria-label={`${text}: התגובה של ${author}`} disabled={pending} className={cn(quietButton, "text-emerald-800! dark:text-emerald-300!")}>
      <CheckCircle2 className="size-4" aria-hidden />
      {text}
    </button>
  );
}
