import { eq } from "drizzle-orm";
import { getDb, profilePictures } from "@electricademy/db";

/** GET /avatars/<id>: the picture of a public profile. Kept for a day only, so that one that was removed goes. */
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const [file] = /^[0-9a-f-]{36}$/.test(id) ? await getDb().select().from(profilePictures).where(eq(profilePictures.id, id)).limit(1) : [];
  if (!file) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(new Uint8Array(file.bytes), {
    headers: {
      "Content-Type": file.mime,
      "Cache-Control": "public, max-age=86400",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
