import { countUnread, getReader, listNotices } from "@/lib/community/store";

export const dynamic = "force-dynamic";

/** What the bell's panel shows. The rest is on /notifications. */
const SHOWN = 8;

export async function GET() {
  const headers = { "Cache-Control": "private, no-store" };
  try {
    const reader = await getReader();
    if (!reader) return Response.json({ unread: 0, notices: [] }, { headers });
    // more than is shown, because what repeats is left out after the reading
    const [unread, notices] = await Promise.all([countUnread(), listNotices(reader.id, 30)]);
    return Response.json({ unread, notices: notices.slice(0, SHOWN) }, { headers });
  } catch (error) {
    console.error("[community] notices failed", error);
    return Response.json({ error: "unavailable" }, { status: 503, headers });
  }
}
