import Link from "next/link";
import { FileText } from "lucide-react";
import { itemHref } from "@/lib/edits/info";
import { isEditing } from "@/lib/session";
import { ItemButton } from "./ItemButton";
import { manageButtonClass } from "./styles";

/** The edit buttons of a lesson's or an article's own page, under its title. */
export async function PageTools({ kind, id, title, editor }: { kind: "lesson" | "article"; id: string; title: string; editor: boolean }) {
  if (editor || !(await isEditing())) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <Link href={`${itemHref(kind, id)}?edit=1`} className={manageButtonClass("solid")}>
        <FileText className="size-4" aria-hidden />
        עריכת התוכן
      </Link>
      <ItemButton kind={kind} id={id} title={title} label="שם, תקציר ופרסום" />
    </div>
  );
}
