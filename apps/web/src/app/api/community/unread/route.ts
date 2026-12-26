import { countUnread } from "@/lib/community/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const unread = await countUnread().catch(() => 0);
  return Response.json({ unread }, { headers: { "Cache-Control": "private, no-store" } });
}
