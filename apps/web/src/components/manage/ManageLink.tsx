import Link from "next/link";
import { Wrench } from "lucide-react";
import { manageButtonClass } from "./styles";

/** From a page of the site to the page of the management centre that is about it. The caller checks who is asking. */
export function ManageLink({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className={manageButtonClass("solid", "ms-auto mb-4")}>
      <Wrench className="size-4" aria-hidden />
      {children}
    </Link>
  );
}
