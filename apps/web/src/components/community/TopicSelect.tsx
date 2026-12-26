"use client";

import { useRouter } from "next/navigation";
import { cn } from "@electricademy/ui";
import { field } from "./styles";

/** The topics on a phone, where a row of nine of them would hide most. Each option is the address of its list. */
export function TopicSelect({ value, options, className }: { value: string; options: { href: string; label: string }[]; className?: string }) {
  const router = useRouter();
  return (
    <select aria-label="נושא" value={value} onChange={(e) => router.push(e.target.value)} className={cn(field, className)}>
      {options.map((o) => (
        <option key={o.href} value={o.href}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
