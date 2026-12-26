import Link from "next/link";
import { CheckCircle2, EyeOff, Lock, Pin } from "lucide-react";
import { Badge, cn } from "@electricademy/ui";
import { messageHref, repliesText } from "@/lib/community/labels";
import type { ThreadRow as Row } from "@/lib/community/store";
import { COMMUNITY_TAGS } from "@/lib/labels";
import { Avatar } from "./Avatar";
import { When } from "./When";

const state = "inline-flex items-center gap-1 text-[13px] font-semibold";

/** The words of a search stand out. */
function Found({ text, query }: { text: string; query: string }) {
  const at = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1;
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <b className="text-slate-900 dark:text-white">{text.slice(at, at + query.length)}</b>
      {text.slice(at + query.length)}
    </>
  );
}

/** A discussion in the list. The whole row opens it; `jump` leads to the first message that the reader has not seen. */
export function ThreadRow({ t, query = "", heading: Heading = "h2" }: { t: Row; query?: string; heading?: "h2" | "h3" }) {
  const fresh = t.fresh === -1 ? "חדש" : t.fresh === 1 ? "תגובה חדשה" : t.fresh > 0 ? `${t.fresh} חדשות` : null;
  return (
    <li className="relative flex gap-3 px-4 py-4 hover:bg-slate-50 lg:gap-4 lg:px-6 lg:py-5 dark:hover:bg-slate-800/50">
      <Avatar person={t.author} className="max-sm:size-9!" />
      <div className="min-w-0 flex-1">
        <Heading className="text-base leading-6 font-bold lg:text-lg">
          <Link href={`/community/${t.id}${t.fresh > 0 ? "?new=1#new" : ""}`} className="line-clamp-2 after:absolute after:inset-0">
            <span dir="auto">{t.title}</span>
          </Link>
        </Heading>
        {t.match && (
          <p className="relative mt-0.5 text-sm">
            <Link href={messageHref(t.id, t.match.id)} className="font-semibold text-brand-700 underline underline-offset-4 dark:text-brand-300">
              נמצא בתגובה של <bdi>{t.match.author}</bdi>
            </Link>
          </p>
        )}
        <p className="mt-0.5 line-clamp-1 text-sm text-slate-600 dark:text-slate-400" dir="auto">
          {t.excerpt ? <Found text={t.excerpt} query={query} /> : "הטקסט שפתח את הדיון נמחק."}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-slate-600 dark:text-slate-400">
          {fresh && <span className="rounded-full bg-brand-600 px-2 py-0.5 text-xs font-bold text-white">{fresh}</span>}
          {t.pinned && (
            <span className={state}>
              <Pin className="size-3.5" aria-hidden />
              נעוץ
            </span>
          )}
          {t.hidden && (
            <span className={cn(state, "text-violet-800 dark:text-violet-200")}>
              <EyeOff className="size-3.5" aria-hidden />
              מוסתר מהמבקרים
            </span>
          )}
          {t.solved ? (
            <span className={cn(state, "text-emerald-800 dark:text-emerald-300")}>
              <CheckCircle2 className="size-3.5" aria-hidden />
              נפתר
            </span>
          ) : (
            t.waiting && <span className={cn(state, "text-amber-800 dark:text-amber-300")}>מחכה לתשובה</span>
          )}
          {t.locked && (
            <span className={state}>
              <Lock className="size-3.5" aria-hidden />
              נעול
            </span>
          )}
          <Badge>{COMMUNITY_TAGS[t.tag] ?? t.tag}</Badge>
          <span>
            {t.lastReplyBy ? (
              <>
                תגובה אחרונה: <bdi>{t.lastReplyBy}</bdi>, <When date={t.activityAt} />
              </>
            ) : (
              <>
                <bdi>{t.author.name}</bdi>, <When date={t.createdAt} />
              </>
            )}
          </span>
          {t.replies > 0 && <span className="sm:hidden">{repliesText(t.replies)}</span>}
        </div>
      </div>
      <p className="w-16 shrink-0 self-center text-center max-sm:hidden">
        <b className="block text-lg leading-6">{t.replies}</b>
        <span className="text-xs text-slate-600 dark:text-slate-400">{t.replies === 1 ? "תגובה" : "תגובות"}</span>
      </p>
    </li>
  );
}
