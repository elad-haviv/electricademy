import { findCourse, getCourseAccess } from "@/lib/courses/access";
import { emptyState, MAX_STATE_BYTES, sanitizeState } from "@/lib/courses/progress";
import { loadProgress, ownerTag, saveProgress } from "@/lib/courses/progressStore";
import { getViewMode } from "@/lib/session";

/**
 * The learner's progress in a course app, kept in their account so a phone and a computer show the same.
 *
 *   GET  /api/courses/<course>/progress                              →  { epoch, owner, state | null }
 *   PUT  /api/courses/<course>/progress  { state, owner?, replace? } →  { epoch, owner, changed, stale, state? }
 *
 * A PUT never overwrites: the copy is merged into the stored one (lib/courses/progress.ts). `replace` is the
 * course app's reset. `state` comes back only when it differs from what was sent. `stale` means the copy that
 * was sent is not to be used any more (it is older than a reset, or `owner` says it belongs to another
 * account) and the browser must take `state` instead. Subscribers only: the same check as for the course's
 * files. Errors are JSON { error }.
 */
const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
const fail = (status: number, error: string) => Response.json({ error }, { status, headers });

async function learner(slug: string) {
  const course = await findCourse(slug);
  if (!course) return { error: fail(404, "אין קורס כזה.") };
  const access = await getCourseAccess(course);
  if (access.status === "hidden") return { error: fail(404, "אין קורס כזה.") };
  if (access.status === "anonymous") return { error: fail(401, "צריך להתחבר כדי לשמור התקדמות.") };
  if (access.status === "locked") return { error: fail(403, "הקורס פתוח למנויי Pro.") };
  return { course, user: access.user };
}

export async function GET(_request: Request, ctx: { params: Promise<{ course: string }> }) {
  const who = await learner((await ctx.params).course);
  if (who.error) return who.error;
  const state = await loadProgress(who.user.id, who.course.slug);
  return Response.json({ epoch: state?.epoch ?? 0, owner: ownerTag(who.user.id), state }, { headers });
}

export async function PUT(request: Request, ctx: { params: Promise<{ course: string }> }) {
  // a page on another site must not be able to write into a signed-in learner's progress
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return fail(403, "הבקשה לא תקינה.");
  if (await getViewMode()) return fail(403, "בתצוגת מבקר שום דבר לא נשמר.");
  const who = await learner((await ctx.params).course);
  if (who.error) return who.error;

  const text = await request.text().catch(() => "");
  if (Buffer.byteLength(text) > MAX_STATE_BYTES) return fail(413, "ההתקדמות גדולה מדי לשמירה.");
  let body: { state?: unknown; owner?: unknown; replace?: unknown } | null = null;
  try {
    body = JSON.parse(text);
  } catch {
    /* handled below */
  }
  const incoming = body && typeof body === "object" ? sanitizeState(body.state) : null;
  if (!incoming) return fail(400, "הבקשה לא תקינה. רעננו את הדף ונסו שוב.");

  const owner = ownerTag(who.user.id);
  const replace = body?.replace === true;
  // a copy left in this browser by another account: it is not merged, and this account's own copy goes back
  if (!replace && typeof body?.owner === "string" && body.owner !== owner) {
    const state = (await loadProgress(who.user.id, who.course.slug)) ?? emptyState();
    return Response.json({ epoch: state.epoch, owner, changed: true, stale: true, state }, { headers });
  }
  const saved = await saveProgress(who.user.id, who.course.slug, incoming, replace);
  return Response.json(
    { epoch: saved.state.epoch, owner, changed: saved.changed, stale: saved.stale, ...(saved.changed ? { state: saved.state } : {}) },
    { headers },
  );
}
