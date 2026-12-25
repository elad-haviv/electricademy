"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { dropEdit, keepMine } from "@/lib/edits/actions";
import type { Attention } from "@/lib/edits/info";
import { ManageButton, manageButtonClass, StatusLine, useAction } from "./ui";

const KINDS = { conflict: "השתנה גם בקוד האתר", orphan: "הפריט כבר לא באתר", draft: "טיוטה" };

/** Drafts, places where the site's code changed too, and edits of what is no longer there. */
export function AttentionList({ items }: { items: Attention[] }) {
  return (
    <ul className="space-y-3">
      {items.map((i) => (
        <Row key={`${i.key}-${i.kind}-${i.revision}`} item={i} />
      ))}
    </ul>
  );
}

function Row({ item }: { item: Attention }) {
  const router = useRouter();
  const [sure, setSure] = useState(false);
  const { busy, message, act } = useAction();
  const drop = (what: "discard" | "reset") => async () => (await act(() => dropEdit(item.key, what, item.revision), "בוצע")) && router.refresh();
  return (
    <li className="space-y-2 rounded-2xl bg-white p-4 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700">
      <p className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-bold text-violet-900 dark:bg-violet-950 dark:text-violet-200">{KINDS[item.kind]}</span>
        {item.href ? (
          <Link href={item.href} className="font-bold underline underline-offset-4">
            {item.title}
          </Link>
        ) : (
          <bdi className="font-bold">{item.title}</bdi>
        )}
        {item.field && <span className="text-sm">{item.field}</span>}
      </p>
      {item.mine && (
        <p className="text-sm leading-6">
          <b>{item.kind === "draft" ? "הטיוטה" : "הנוסח שלך"}:</b> {item.mine}
        </p>
      )}
      {item.theirs && (
        <p className="text-sm leading-6">
          <b>הנוסח החדש:</b> {item.theirs}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {item.inEditor && item.href ? (
          <Link href={`${item.href}?edit=1`} className={manageButtonClass()}>
            {item.kind === "conflict" ? "בחירת נוסח" : "פתיחה בעורך"}
          </Link>
        ) : (
          item.kind === "conflict" && (
            <>
              <ManageButton disabled={busy} onClick={async () => (await act(() => keepMine(item.key, item.revision), "הנוסח שלך נשאר")) && router.refresh()}>
                להשאיר את שלי
              </ManageButton>
              <ManageButton disabled={busy} onClick={drop("reset")}>
                לעבור לנוסח החדש
              </ManageButton>
            </>
          )
        )}
        {item.kind === "draft" && (
          <ManageButton look="quiet" disabled={busy} onClick={sure ? drop("discard") : () => setSure(true)}>
            {sure ? "כן, למחוק את הטיוטה" : "מחיקת הטיוטה"}
          </ManageButton>
        )}
        {item.kind === "orphan" && (
          <ManageButton disabled={busy} onClick={drop("reset")}>
            הסרה מהרשימה
          </ManageButton>
        )}
        <StatusLine message={message} />
      </div>
    </li>
  );
}
