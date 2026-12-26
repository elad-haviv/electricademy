import Link from "next/link";
import { Pencil } from "lucide-react";
import { cn } from "@electricademy/ui";
import { itemHref } from "@/lib/edits/info";
import { editKey } from "@/lib/edits/keys";
import { readEdit } from "@/lib/edits/store";
import { seesHidden } from "@/lib/visibility";
import { ItemButton } from "./ItemButton";
import { cornerToolClass } from "./styles";

/** What a manager does with a lesson's or an article's text: a pencil that opens the visual editor, and the settings. */
export async function PageTools({ kind, id, title, editor, readable = true, corner = false }: { kind: "lesson" | "article"; id: string; title: string; editor: boolean; /** There is a text, and this account may open it. */ readable?: boolean; /** It stands in the sheet of a ReadingPage. */ corner?: boolean }) {
  if (editor || !(await seesHidden())) return null;
  const draft = (await readEdit(editKey(kind, id, "body")))?.draft != null;
  const label = draft ? "המשך עריכת הטיוטה" : "עריכת התוכן";
  return (
    <div className={cn("mb-4 flex justify-end gap-1.5", corner && "lg:absolute lg:end-1 lg:top-1 lg:mb-0")}>
      <ItemButton kind={kind} id={id} title={title} />
      {readable && (
        <Link href={`${itemHref(kind, id)}?edit=1`} aria-label={`${label}: ${title}`} title={label} className={cn(cornerToolClass, draft && "w-auto gap-1.5 px-2 text-sm font-bold")}>
          {draft && "טיוטה"}
          <Pencil className="size-4" aria-hidden />
        </Link>
      )}
    </div>
  );
}
