import { countUnread } from "@/lib/community/store";
import { tellNews } from "@/lib/newsStore";

export const dynamic = "force-dynamic";

export async function GET() {
  await tellNews();
  const unread = await countUnread().catch(() => 0);
  return Response.json({ unread }, { headers: { "Cache-Control": "private, no-store" } });
}
