import { EyeOff } from "lucide-react";
import { isPublic, type Publishable } from "@electricademy/content/visibility";

/** Marks what only the site's admins see. Renders nothing for public content. */
export function HiddenBadge({ item }: { item: Publishable }) {
  if (isPublic(item)) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-rose-800 dark:bg-rose-950 dark:text-rose-200">
      <EyeOff className="size-3.5" aria-hidden />
      לא ציבורי
    </span>
  );
}
