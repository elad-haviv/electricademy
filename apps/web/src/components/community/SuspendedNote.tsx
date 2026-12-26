import { isOpenEnded, REASONS, shortDate } from "@/lib/community/labels";
import { getSuspension, type Reader } from "@/lib/community/store";
import { AppealForm } from "./Decision";
import { AppealState } from "./Message";

/** In place of the reply box, for a member whose writing was suspended. */
export async function SuspendedNote({ reader }: { reader: Reader }) {
  const d = await getSuspension(reader.id);
  return (
    <div className="space-y-2 rounded-xl bg-amber-50 p-4 text-sm text-amber-950 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-100 dark:ring-amber-900">
      <p className="text-base font-bold">הכתיבה שלך בקהילה הושעתה {isOpenEnded(reader.suspended!) ? "עד להודעה חדשה" : `עד ${shortDate(reader.suspended!)}`}.</p>
      {d?.reason && <p>הסיבה: {REASONS[d.reason]}.</p>}
      {d?.note && <p className="whitespace-pre-wrap">{d.note}</p>}
      <p>אפשר לקרוא וללמוד כרגיל.</p>
      {d?.appeal && <AppealState appeal={d.appeal} mine />}
      {d?.canAppeal && <AppealForm logId={d.id} />}
    </div>
  );
}
