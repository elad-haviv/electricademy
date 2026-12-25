"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { undoChange } from "@/lib/edits/actions";
import { ManageButton, StatusLine, useAction } from "./ui";

/** Puts back what was there before one change, whatever has happened to the field since. */
export function UndoButton({ id }: { id: number }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const { busy, message, act } = useAction();
  return (
    <div className="flex flex-wrap items-center gap-2">
      {asking ? (
        <>
          <span className="text-sm font-semibold">להחזיר את מה שהיה לפני השינוי הזה?</span>
          <ManageButton
            look="solid"
            disabled={busy}
            onClick={async () => {
              if (await act(() => undoChange(id), "הוחזר.")) router.refresh();
              setAsking(false);
            }}
          >
            כן, להחזיר
          </ManageButton>
          <ManageButton onClick={() => setAsking(false)}>לא</ManageButton>
        </>
      ) : (
        <ManageButton onClick={() => setAsking(true)}>החזרת מה שהיה לפני</ManageButton>
      )}
      <StatusLine message={message} />
    </div>
  );
}
