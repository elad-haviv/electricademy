import fs from "node:fs/promises";
import path from "node:path";
import { contentRoot } from "@electricademy/content";
import { courseFile } from "@/lib/courses/files";
import { getCurrentAccess } from "@/lib/session";
import { canUseSimulator, getSimulator } from "@/lib/simulators";

/**
 * GET /sim-app/<folder>/<file>
 * Serves the simulators that are part of this site (content/simulators/<folder>). A page is named after its
 * simulator (<slug>.html) and follows its registry row: a 404 while it is not public, and the simulator's own page,
 * with the paywall, for someone without Pro. The scripts, styles and fonts the pages share are open: they are public
 * in the repo they come from, and are of no use without a page.
 */
export async function GET(request: Request, ctx: { params: Promise<{ app: string; path: string[] }> }) {
  const { app, path: segments } = await ctx.params;
  const closed = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
  const notFound = () => new Response("Not found", { status: 404, headers: closed });

  // the same short list of file types and safe names as the course apps
  const file = courseFile(segments);
  if (!file || !/^[a-z0-9-]{1,64}$/.test(app)) return notFound();

  const page = file.rel.endsWith(".html");
  if (page) {
    const sim = await getSimulator(file.rel.slice(0, -".html".length));
    if (!sim || sim.url !== `/sim-app/${app}/${file.rel}`) return notFound();
    if (!canUseSimulator(sim, await getCurrentAccess())) {
      return new Response(null, { status: 307, headers: { ...closed, Location: `/simulators/${sim.slug}` } });
    }
  }

  const body = await fs.readFile(path.join(contentRoot(), "simulators", app, file.rel)).catch(() => null);
  if (!body) return notFound();
  const versioned = new URL(request.url).searchParams.has("v");
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": file.type,
      "Cache-Control": page ? "private, no-cache" : versioned ? "public, max-age=31536000, immutable" : "public, max-age=86400",
      "X-Robots-Tag": "noindex",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
      "X-Frame-Options": "SAMEORIGIN",
    },
  });
}
