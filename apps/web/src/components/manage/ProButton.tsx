"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { setPro } from "@/lib/edits/actions";
import { ManageButton, StatusLine, useAction } from "./ui";

export function ProButton({ email, name, on }: { email: string; name: string; on: boolean }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const { busy, message, act } = useAction();
  if (!asking) {
    return (
      <>
        <StatusLine message={message} />
        <ManageButton aria-label={`${on ? "ביטול Pro" : "מתן Pro"}: ${name}`} onClick={() => setAsking(true)}>
          {on ? "ביטול Pro" : "מתן Pro"}
        </ManageButton>
      </>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold">{on ? `לבטל את ה-Pro של ${name}?` : `לתת Pro ל-${name}, בלי תשלום ובלי תאריך סיום?`}</span>
      <ManageButton
        look="solid"
        disabled={busy}
        onClick={async () => {
          if (await act(() => setPro(email, !on), on ? "בוטל" : "ניתן")) router.refresh();
          setAsking(false);
        }}
      >
        כן
      </ManageButton>
      <ManageButton onClick={() => setAsking(false)}>לא</ManageButton>
    </div>
  );
}
