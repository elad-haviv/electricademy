import "server-only";
import { countCommunityWork } from "../community/store";
import { countOpenFeedback } from "../feedback/store";
import { cache } from "react";
import { countDistinct, like } from "drizzle-orm";
import * as repo from "@electricademy/content";
import { isLessonPublic, isPublic } from "@electricademy/content";
import { getDb, lessonProgress, simulators } from "@electricademy/db";
import { COURSES } from "../courses";
import { SITE_IMAGES, SITE_TEXTS, type SiteImageKey, type SiteTextKey } from "../siteTexts";
import { getArticle, getCourse, getCourses, getModule, getTrack, getTracks, hasOwnTier, listArticles, listBaseArticles, withSimEdits } from "./catalog";
import { editKey, FIELD_LABELS, FIELDS, KIND_LABELS, parseKey, PRICE_TAG, type EditField, type EditKind } from "./keys";
import { mergeBody } from "./mdx";
import { wasTold } from "../newsStore";
import { writerOptions } from "../writers";
import { resolveField, type EditState } from "./resolve";
import { listBodyEdits, readEdit, readEdits } from "./store";
import type { ContentEdit } from "./types";

/** The repository's own version of an item, or null when there is no such item. */
export async function baseItem(kind: EditKind, id: string): Promise<Partial<Record<EditField, unknown>> | null> {
  const [a = "", b = "", c = ""] = id.split("/");
  switch (kind) {
    case "track": {
      const t = repo.getTrack(a);
      return t ? { title: t.title, description: t.description, audience: t.audience, image: t.image, public: t.public === true, order: t.modules.map((m) => m.slug), tags: [PRICE_TAG], ...(hasOwnTier(t) && { tier: t.tier }) } : null;
    }
    case "module": {
      const m = repo.getModule(a, b)?.module;
      return m ? { title: m.title, description: m.description, public: m.public !== false, order: m.lessons.map((l) => l.slug) } : null;
    }
    case "lesson": {
      const l = repo.getModule(a, b)?.module.lessons.find((x) => x.slug === c);
      if (!l) return null;
      const doc = repo.getLesson(a, b, c);
      return { title: doc?.frontmatter.title ?? l.title, summary: doc?.frontmatter.summary ?? l.summary ?? "", public: l.public !== false, ...(doc && { body: doc.body }) };
    }
    case "article": {
      const meta = (await listBaseArticles()).find((x) => x.slug === a);
      return meta ? { title: meta.title, summary: meta.summary, author: meta.author, writer: meta.writer ?? "", image: meta.image ?? null, public: meta.public === true, tags: [], body: repo.getArticle(a)?.body ?? "" } : null;
    }
    case "course": {
      const course = COURSES.find((x) => x.slug === a);
      return course ? { title: course.title, description: course.description, image: course.image, public: course.public, tags: [PRICE_TAG] } : null;
    }
    case "sim": {
      const row = (await getDb().select().from(simulators)).find((s) => s.slug === a);
      return row ? { title: row.name, description: row.description, public: row.public, tier: row.tier, tags: [PRICE_TAG] } : null;
    }
    case "banner":
      return Object.hasOwn(SITE_IMAGES, id) ? { image: SITE_IMAGES[id as SiteImageKey].src } : null;
    case "site":
      return Object.hasOwn(SITE_TEXTS, id) ? { text: SITE_TEXTS[id as SiteTextKey].text } : null;
  }
}

/** Every text in the repository. */
export function repositoryTexts(): { kind: EditKind; id: string; body: string }[] {
  const lessons = repo.TRACKS.flatMap((t) => t.modules.flatMap((m) => m.lessons.map((l) => ({ id: `${t.slug}/${m.slug}/${l.slug}`, doc: repo.getLesson(t.slug, m.slug, l.slug) }))));
  return [
    ...lessons.flatMap(({ id, doc }) => (doc ? [{ kind: "lesson" as const, id, body: doc.body }] : [])),
    ...repo.listArticles().map((a) => ({ kind: "article" as const, id: a.slug, body: repo.getArticle(a.slug)?.body ?? "" })),
  ];
}

/** The item's page, or where a text of the site shows. */
export function itemHref(kind: EditKind, id: string): string {
  if (kind === "module") return `/tracks/${id.split("/")[0]}#module-${id.split("/")[1]}`;
  if (kind === "site") return id.startsWith("owner.") ? "/admin/site" : id.startsWith("home.") ? "/" : `/${id.split(".")[0]}`;
  if (kind === "banner") return SITE_IMAGES[id as SiteImageKey]?.href ?? "/";
  return `/${{ track: "tracks", lesson: "tracks", article: "articles", course: "courses", sim: "simulators" }[kind]}/${id}`;
}

/** The name of an item as the site shows it now. */
export async function itemTitle(kind: EditKind, id: string): Promise<string> {
  if (kind === "site") return SITE_TEXTS[id as SiteTextKey]?.label ?? id;
  if (kind === "banner") return SITE_IMAGES[id as SiteImageKey]?.label ?? id;
  const base = await baseItem(kind, id);
  const edit = (await readEdits()).edits.get(editKey(kind, id, "title"));
  return resolveField(edit, (base?.title as string | undefined) ?? id).value;
}

export interface FieldInfo {
  field: EditField;
  label: string;
  /** On the site now. */
  value: string;
  /** Saved and not on the site. */
  draft: string | null;
  /** The repository's version. */
  base: string;
  state: EditState;
  revision: number;
  /** The values to choose from, for a field that is not typed. */
  options?: { value: string; label: string }[];
}

export interface ItemInfo {
  kind: EditKind;
  id: string;
  kindLabel: string;
  title: string;
  href: string;
  fields: FieldInfo[];
  publicity: { value: boolean; revision: number; consequences: string[]; warning?: string } | null;
  order: { items: { slug: string; title: string }[]; revision: number; label: string } | null;
  /** Address of the visual editor, for an item that has a text of its own. */
  editorHref: string | null;
  /** Created on the site and not in the repository, so it can be deleted here. */
  removable: boolean;
}

const LONG: readonly EditField[] = ["description", "summary", "text"];
export const isLong = (field: EditField) => LONG.includes(field);

export async function itemInfo(kind: EditKind, id: string): Promise<ItemInfo | null> {
  const base = await baseItem(kind, id);
  if (!base) return null;
  const { edits } = await readEdits();
  const edit = (field: EditField) => edits.get(editKey(kind, id, field));
  const text = (v: unknown) => (typeof v === "string" ? v : "");
  const fields = (FIELDS[kind] as readonly EditField[])
    .filter((f) => !["public", "order", "body", "created", "tier", "tags", "author"].includes(f))
    .map((field): FieldInfo => {
      const e = edit(field);
      const { value, state } = resolveField(e, base[field]);
      return { field, label: FIELD_LABELS[field], value: text(value), draft: typeof e?.draft === "string" ? e.draft : null, base: text(base[field]), state, revision: e?.revision ?? 0 };
    });
  const writer = fields.find((f) => f.field === "writer");
  if (writer) writer.options = await writerOptions(writer.value);
  const [track = "", module = ""] = id.split("/");
  const order =
    kind === "track"
      ? { label: "סדר המודולים", items: (await getTrack(id))?.modules ?? [] }
      : kind === "module"
        ? { label: "סדר השיעורים", items: (await getModule(track, module))?.module.lessons ?? [] }
        : null;
  const shown = typeof base.public === "boolean" ? resolveField(edit("public"), base.public).value : null;
  return {
    kind,
    id,
    kindLabel: KIND_LABELS[kind],
    title: await itemTitle(kind, id),
    href: itemHref(kind, id),
    fields,
    publicity: shown === null ? null : { value: shown, revision: edit("public")?.revision ?? 0, ...(await consequences(kind, id, !shown)) },
    order: order && order.items.length > 1 ? { label: order.label, items: order.items.map((i) => ({ slug: i.slug, title: i.title })), revision: edit("order")?.revision ?? 0 } : null,
    editorHref: typeof base.body === "string" ? `${itemHref(kind, id)}?edit=1` : null,
    removable: kind === "article" && !repo.getArticle(id),
  };
}

const lessonsText = (n: number) => (n === 1 ? "שיעור כתוב אחד" : `${n} שיעורים כתובים`);

/** The other one of a track and the course it is made of. */
export function twinOf(kind: EditKind, id: string): { kind: EditKind; id: string } | null {
  const track = repo.TRACKS.find((t) => t.course && (kind === "track" ? t.slug : kind === "course" ? t.course : null) === id);
  return !track ? null : kind === "track" ? { kind: "course", id: track.course! } : { kind: "track", id: track.slug };
}

/** A course and the track that is made of it: the track shows the course's screens, so it cannot be public alone. */
export function publicPartner(kind: EditKind, id: string, publish: boolean): { kind: EditKind; id: string } | null {
  if (kind === "track" && publish) {
    const course = repo.getTrack(id)?.course;
    return course ? { kind: "course", id: course } : null;
  }
  if (kind === "course" && !publish) {
    const track = repo.TRACKS.find((t) => t.course === id);
    return track ? { kind: "track", id: track.slug } : null;
  }
  return null;
}

/** What visitors will see after the item is published or hidden, for the question before it. */
async function consequences(kind: EditKind, id: string, publish: boolean): Promise<{ consequences: string[]; warning?: string }> {
  const out: string[] = [];
  const [a = "", b = "", c = ""] = id.split("/");
  const track = ["track", "module", "lesson"].includes(kind) ? await getTrack(a) : undefined;
  let warning: string | undefined;
  if (track) {
    const lessons = track.modules
      .filter((m) => kind === "track" || m.slug === b)
      .flatMap((m) => m.lessons.filter((l) => (kind !== "lesson" || l.slug === c) && repo.hasLesson(a, m.slug, l.slug)).map((l) => ({ m, l })));
    if (publish) {
      const after = { track: kind === "track" || isPublic(track), module: kind === "module", lesson: kind === "lesson" };
      const opens = lessons.filter(({ m, l }) => after.track && (after.module || m.public !== false) && (after.lesson || l.public !== false)).length;
      if (kind === "track") out.push("המסלול יופיע ברשימת המסלולים, ואם בחרת בו גם בדף הבית.");
      if (opens) out.push(kind === "lesson" ? "השיעור ייפתח למבקרים." : `${lessonsText(opens)} ייפתחו למבקרים.`);
      if (kind !== "lesson" && lessons.length > opens) out.push(`${lessonsText(lessons.length - opens)} יישארו מוסתרים ויופיעו כ"בקרוב".`);
      if (kind !== "track" && !isPublic(track)) out.push("המסלול עצמו עוד לא ציבורי, ולכן מבקרים לא יראו שינוי עד שהוא יתפרסם.");
      else if (kind === "lesson" && track.modules.find((m) => m.slug === b)?.public === false) out.push("המודול עצמו מוסתר, ולכן מבקרים לא יראו שינוי עד שהוא יתפרסם.");
      if (!lessons.length) out.push('עוד אין כאן תוכן כתוב. מבקרים יראו "בקרוב".');
      if (track.tier === "pro") out.push("הלימוד עצמו פתוח למנויי Pro.");
    } else {
      out.push(kind === "track" ? "המסלול ייעלם מהאתר, והכתובת שלו תציג למבקרים שהעמוד לא נמצא." : 'מבקרים יראו רק את השם, עם "בקרוב".');
      const [row] = await getDb()
        .select({ n: countDistinct(lessonProgress.userId) })
        .from(lessonProgress)
        .where(like(lessonProgress.lessonPath, `${id}${kind === "lesson" ? "" : "/"}%`));
      if (row?.n) out.push(`${row.n === 1 ? "לומד אחד כבר סימן" : `${row.n} לומדים כבר סימנו`} כאן התקדמות. היא נשמרת ותחזור עם הפרסום.`);
    }
  } else if (kind === "article") {
    out.push(publish ? "המאמר יופיע ברשימת המאמרים, בדף הבית אם הוא מהחדשים, ובעדכוני RSS." : "המאמר ייעלם מהאתר, והכתובת שלו תציג למבקרים שהעמוד לא נמצא.");
    if (publish && !(await getArticle(id))?.body.trim()) warning = "המאמר עוד ריק.";
  } else out.push(publish ? "העמוד יופיע באתר לכל המבקרים." : "העמוד ייעלם מהאתר, והכתובת שלו תציג למבקרים שהוא לא נמצא.");

  if (publish && ["track", "course", "article"].includes(kind)) {
    const other = twinOf(kind, id);
    if (!(await wasTold([`${kind}:${id}`, ...(other ? [`${other.kind}:${other.id}`] : [])]).catch(() => true))) out.push("כעשר דקות אחרי הפרסום המשתמשים יקבלו על זה התראה באתר. אם תסתירו לפני כן, לא תישלח התראה.");
  }
  const partner = publicPartner(kind, id, publish);
  if (partner) {
    const twin = partner.kind === "course" ? await getCourse(partner.id) : await getTrack(partner.id);
    if (twin && isPublic(twin) !== publish) out.push(`${partner.kind === "course" ? "גם הקורס" : "גם המסלול"} "${twin.title}" ${publish ? "יתפרסם" : "יוסתר"}, כי שניהם מציגים אותו תוכן.`);
  }
  if (publish && id.split("/")[0] === "high-voltage") warning = "לפני הפרסום צריך שמהנדס או חשמלאי עם רישיון למתח גבוה יקרא את התוכן.";
  return { consequences: out, ...(warning && { warning }) };
}

/* ───────────── The management centre ───────────── */

export interface Attention {
  key: string;
  title: string;
  field: string;
  href: string;
  kind: "conflict" | "orphan" | "draft";
  mine: string;
  theirs: string;
  revision: number;
  /** The visual editor opens on the places to choose between. */
  inEditor: boolean;
}

const shortText = (v: unknown) => (typeof v === "string" ? v : typeof v === "boolean" ? (v ? "ציבורי" : "לא ציבורי") : v === null || v === undefined ? "" : JSON.stringify(v)).slice(0, 400);

/** What waits for the owner: places where the repository changed too, edits of items that are gone, and drafts. */
export async function listAttention(): Promise<Attention[]> {
  const rows: ContentEdit[] = [...(await readEdits()).edits.values(), ...(await listBodyEdits().catch(() => []))];
  const out: Attention[] = [];
  for (const row of rows) {
    const key = parseKey(row.key);
    if (row.value === null && row.draft === null) continue;
    const base = key && (await baseItem(key.kind, key.id));
    // the leftovers of an article that the owner deleted
    if (key?.kind === "article" && !base && rows.some((r) => r.key === editKey("article", key.id, "created"))) continue;
    if (!key || !base || (key.field !== "created" && base[key.field] === undefined)) {
      out.push({ key: row.key, title: row.key, field: "", href: "", kind: "orphan", mine: shortText(row.value ?? row.draft), theirs: "", revision: row.revision, inEditor: false });
      continue;
    }
    if (key.field === "created" || key.field === "order") continue;
    const item = { key: row.key, title: await itemTitle(key.kind, key.id), field: FIELD_LABELS[key.field], href: itemHref(key.kind, key.id), revision: row.revision, inEditor: key.field === "body" };
    const repoValue = base[key.field];
    const conflicts = key.field === "body" && typeof row.value === "string" ? mergeBody(row.value, String(row.base ?? ""), String(repoValue)).conflicts : [];
    if (conflicts.length) out.push({ ...item, kind: "conflict", mine: shortText(conflicts[0]!.mine), theirs: shortText(conflicts[0]!.theirs) });
    else if (key.field !== "body" && resolveField(row, repoValue).state === "conflict") out.push({ ...item, kind: "conflict", mine: shortText(row.value), theirs: shortText(repoValue) });
    if (row.draft !== null) out.push({ ...item, kind: "draft", mine: key.field === "body" ? "" : shortText(row.draft), theirs: "" });
  }
  return out;
}

/** How many things wait for an answer of the owner, for the dot on the menu. A draft waits quietly. */
export const countAttention = cache(async () => {
  const [items, community, feedback] = await Promise.all([listAttention().catch(() => []), countCommunityWork().catch(() => 0), countOpenFeedback().catch(() => 0)]);
  return items.filter((a) => a.kind !== "draft").length + community + feedback;
});

export interface ContentRow {
  kind: EditKind;
  id: string;
  title: string;
  /** The track of a lesson. */
  context: string;
  href: string;
  public: boolean;
  /** Its own flag is on, and something above it hides it. */
  hiddenAbove: boolean;
  written: boolean;
}

/** Everything that can be published, for the table of the management centre. */
export async function listContent(): Promise<ContentRow[]> {
  const row = (kind: EditKind, id: string, title: string, own: boolean, extra: Partial<ContentRow> = {}): ContentRow => ({
    kind, id, title, context: "", href: itemHref(kind, id), public: own, hiddenAbove: false, written: true, ...extra,
  });
  const sims = await withSimEdits(await getDb().select().from(simulators));
  return [
    ...(await getTracks()).flatMap((t) => [
      row("track", t.slug, t.title, isPublic(t)),
      // the lessons of a track made of a course are the course's screens
      ...(t.course
        ? []
        : t.modules.flatMap((m) =>
            m.lessons.map((l) =>
              row("lesson", `${t.slug}/${m.slug}/${l.slug}`, l.title, l.public !== false, {
                context: `${t.title} · ${m.title}`,
                hiddenAbove: l.public !== false && !isLessonPublic(t, m, l),
                written: repo.hasLesson(t.slug, m.slug, l.slug),
              }),
            ),
          )),
    ]),
    ...(await listArticles()).map((a) => row("article", a.slug, a.title, isPublic(a))),
    ...(await getCourses()).map((c) => row("course", c.slug, c.title, isPublic(c))),
    ...sims.map((s) => row("sim", s.slug, s.name, isPublic(s))),
  ];
}

/** Everything the visual editor needs to open a text. */
export async function editorState(kind: "lesson" | "article", id: string) {
  const base = (await baseItem(kind, id))?.body;
  if (typeof base !== "string") return null;
  const edit = await readEdit(editKey(kind, id, "body"));
  const published = typeof edit?.value === "string" ? mergeBody(edit.value, String(edit.base ?? ""), base) : { text: base, conflicts: [] };
  const draft = typeof edit?.draft === "string" ? edit.draft : null;
  // a draft is nobody's but the owner's: where both changed, theirs stays
  const text = draft === null ? published.text : mergeDraft(draft, String(edit?.draftBase ?? ""), base);
  return { base, published: published.text, conflicts: published.conflicts, text, isDraft: draft !== null, revision: edit?.revision ?? 0, edit };
}

function mergeDraft(draft: string, draftBase: string, base: string): string {
  const { conflicts } = mergeBody(draft, draftBase, base);
  return mergeBody(draft, draftBase, base, conflicts.map(() => "mine" as const)).text;
}
