import Link from "next/link";
import { cn } from "@electricademy/ui";
import { BrandEmblem } from "./home/EngineeringIcons";

/** `user`: more stands next to it in the header, so that where there is little room only the emblem is left. */
export function Logo({ user = null }: { user?: "member" | "manager" | null }) {
  return (
    <Link href="/" className="group flex min-w-0 items-center gap-2 min-[360px]:gap-2.5">
      <BrandEmblem className="size-10 shrink-0 transition-transform duration-200 group-hover:scale-105" />
      <span className="sr-only">Electricademy, דף הבית</span>
      <span aria-hidden className={cn("flex flex-col leading-tight", user && "lg:max-[84rem]:hidden md:max-[52rem]:hidden", user === "manager" && "max-sm:hidden md:max-lg:hidden")}>
        <span dir="ltr" className="text-end text-base font-black tracking-tight min-[360px]:text-lg">
          Electricademy
        </span>
        <span className="hidden text-[11px] font-medium text-slate-500 whitespace-nowrap sm:max-md:block xl:block dark:text-slate-400">לומדים חשמל, מאפס ועד מומחיות</span>
      </span>
    </Link>
  );
}
