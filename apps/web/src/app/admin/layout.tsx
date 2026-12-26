import type { ReactNode } from "react";
import { AdminNav } from "@/components/manage/AdminNav";
import { countCommunityWork } from "@/lib/community/store";
import { countOpenFeedback } from "@/lib/feedback/store";
import { canManage } from "@/lib/session";

/** Every page here checks canManage() by itself as well: a layout is not run again on each navigation. */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const waiting = (await canManage()) && {
    "/admin/community": await countCommunityWork().catch(() => 0),
    "/admin/feedback": await countOpenFeedback().catch(() => 0),
  };
  return (
    <>
      {waiting && <AdminNav waiting={waiting} />}
      {children}
    </>
  );
}
