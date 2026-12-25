"use client";

import { useRouter } from "next/navigation";
import { setNoteStatus } from "@/lib/edits/actions";
import { ManageButton, StatusLine, useAction } from "./ui";

export function NoteStatus({ id, closed }: { id: number; closed: boolean }) {
  const router = useRouter();
  const { busy, message, act } = useAction();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ManageButton disabled={busy} onClick={async () => (await act(() => setNoteStatus(id, closed ? "open" : "closed"), closed ? "נפתחה מחדש" : "סומנה כטופלה")) && router.refresh()}>
        {closed ? "פתיחה מחדש" : "סימון כטופל"}
      </ManageButton>
      <StatusLine message={message} />
    </div>
  );
}
