"use client";

import { useRouter } from "next/navigation";
import { hideFromCommunity } from "@/lib/edits/actions";
import { ManageButton, StatusLine, useAction } from "./ui";

/** Takes a discussion or a reply off the site, or puts it back. Nothing is deleted. */
export function HideButton({ type, id, hidden }: { type: "thread" | "post"; id: number; hidden: boolean }) {
  const router = useRouter();
  const { busy, message, act } = useAction();
  return (
    <div className="mt-3 flex flex-wrap items-center gap-3">
      <ManageButton disabled={busy} onClick={async () => (await act(() => hideFromCommunity(type, id, !hidden), hidden ? "חזר לאתר" : "הוסתר מהמבקרים")) && router.refresh()}>
        {hidden ? "החזרה לאתר" : "הסתרה מהמבקרים"}
      </ManageButton>
      <StatusLine message={message} />
    </div>
  );
}
