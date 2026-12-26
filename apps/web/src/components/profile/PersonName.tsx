import Link from "next/link";
import { cn } from "@electricademy/ui";
import { profileHref } from "@/lib/community/profile";

/** The name of a member, as a link to their profile when they have one. */
export function PersonName({ person, className }: { person: { id: string; name: string; profile: boolean }; className?: string }) {
  if (!person.profile) return <bdi className={className}>{person.name}</bdi>;
  return (
    <Link href={profileHref(person.id)} prefetch={false} className={cn("hover:underline", className)}>
      <bdi>{person.name}</bdi>
    </Link>
  );
}
