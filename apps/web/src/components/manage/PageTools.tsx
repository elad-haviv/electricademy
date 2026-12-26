import Link from "next/link";
import { FileText } from "lucide-react";
import { itemHref } from "@/lib/edits/info";
import { editKey } from "@/lib/edits/keys";
import { readEdit } from "@/lib/edits/store";
import { isEditing } from "@/lib/session";
import { ItemButton } from "./ItemButton";
import { manageButtonClass } from "./styles";

/** The edit buttons of a lesson's or an article's own page, under its title. */
export async function PageTools({ kind, id, title, editor }: { kind: "lesson" | "article"; id: string; title: string; editor: boolean }) {
  if (editor || !(await isEditing())) return null;
  const draft = (await readEdit(editKey(kind, id, "body")))?.draft != null;
  return (
    <div className="mt-3 mb-6 flex flex-wrap gap-2">
      <Link href={`${itemHref(kind, id)}?edit=1`} className={manageButtonClass("solid")}>
        <FileText className="size-4" aria-hidden />
        {draft ? "המשך עריכת הטיוטה" : "עריכת התוכן"}
      </Link>
      <ItemButton kind={kind} id={id} title={title} label="פרסום והגדרות" />
      {draft && <p className="w-full text-sm font-semibold text-violet-800 dark:text-violet-200">יש טיוטה שעוד לא באתר. כאן רואים את הנוסח שבאתר.</p>}
    </div>
  );
}
