#!/usr/bin/env node
/**
 * Accessibility check: runs axe-core (WCAG 2.0 / 2.1, levels A and AA) on the site's key routes and states,
 * on mobile and desktop, in light and dark mode. Exits with 1 when any violation is found.
 *
 *   pnpm --filter @electricademy/web test:a11y                 # against http://localhost:3000
 *   A11Y_BASE_URL=http://localhost:3103 pnpm --filter @electricademy/web test:a11y
 *   ... test:a11y -- --only=license-exam --variants=mobile-dark --json=out.json --verbose
 *
 * Needs a running site with a seeded database. The signed-in routes (dashboard, licence exam) use the
 * dev login, so start the server with AUTH_DEV_LOGIN=true; without it they are skipped with a warning.
 * The subscribers' pages (the course app) need a dev user with a Pro subscription: give its email in
 * A11Y_PRO_EMAIL (docs/ARCHITECTURE.md, "Courses"); without it they are skipped with a warning.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium, devices } from "playwright";

const require = createRequire(import.meta.url);
const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v ?? true];
  }),
);
const BASE = (process.env.A11Y_BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
/** Best-practice rules that back up manual checks of headings and landmarks (1.3.1, 2.4.1, 2.4.6). */
const EXTRA_RULES = ["page-has-heading-one", "landmark-one-main", "landmark-unique", "heading-order", "region", "landmark-no-duplicate-banner", "landmark-no-duplicate-contentinfo"];
const VARIANTS = {
  "mobile-light": { ...devices["iPhone 13"], colorScheme: "light" },
  "mobile-dark": { ...devices["iPhone 13"], colorScheme: "dark" },
  "desktop-light": { viewport: { width: 1440, height: 900 }, colorScheme: "light" },
  "desktop-dark": { viewport: { width: 1440, height: 900 }, colorScheme: "dark" },
};
const variantNames = typeof args.variants === "string" ? args.variants.split(",") : Object.keys(VARIANTS);

/** Public pages: [name, path]. */
const PAGES = [
  ["home", "/"],
  ["tracks", "/tracks"],
  ["track", "/tracks/basics"],
  ["lesson", "/tracks/basics/circuits/ohms-law"],
  ["course", "/courses/building-maintenance"],
  ["simulators", "/simulators"],
  ["facility", "/facility"],
  ["simulator", "/simulators/hv-edu"],
  ["tools", "/tools"],
  ["tool-cable", "/tools/cable-selection"],
  ["tool-voltage-drop", "/tools/voltage-drop"],
  ["tool-short-circuit", "/tools/transformer-short-circuit"],
  ["tool-trip-curve", "/tools/trip-curve"],
  ["law", "/law"],
  ["law-doc", "/law/electricity-law"],
  ["law-interpretations", "/law/interpretations"],
  ["law-interpretation", "/law/interpretations/03-02-18"],
  ["articles", "/articles"],
  ["article", "/articles/why-power-factor-matters"],
  ["community", "/community"],
  ["community-thread", "/community/1"],
  ["community-rules", "/community/rules"],
  ["login", "/login"],
  ["pricing", "/pricing"],
  ["products", "/products"],
  ["flow-engine", "/products/flow-engine"],
  ["accessibility", "/accessibility"],
  ["license-exam", "/license-exam"],
  ["not-found", "/no-such-page"],
  ["course", "/tracks/final-project"],
  ["course-signed-out", "/tracks/final-project/loads/product"],
];

/** Signed-in pages and interactive states. Each step returns the states to audit. */
const FLOWS = [
  ["report-mistake", async (page, audit) => {
    await open(page, "/articles/why-power-factor-matters");
    await page.getByRole("button", { name: "ספרו לנו" }).click();
    await page.getByRole("dialog").getByRole("textbox").fill("בדיקת נגישות: כאן יש טעות");
    await audit("report-form");
    await page.getByRole("dialog").getByRole("button", { name: "שליחה" }).click();
    await page.getByText("תודה, הדיווח נשלח.").waitFor();
    await audit("report-sent");
    await open(page, "/notifications");
    await audit("report-list");
  }],
  // The community, as a member: the editor with its panels, the menu of a message and the report.
  ["community-member", async (page, audit) => {
    await open(page, "/community/new");
    await page.locator(".ProseMirror").waitFor();
    await page.getByRole("button", { name: "קישור", exact: true }).click();
    await audit("community-new");
    await open(page, "/community/1");
    const editor = page.locator("[data-composer] .ProseMirror");
    await editor.waitFor();
    const first = page.locator("article.message-target").first();
    await first.getByRole("button", { name: "ציטוט" }).click();
    await page.getByRole("button", { name: /^סימנים/ }).click();
    await editor.pressSequentially("@");
    await page.getByRole("option").first().waitFor();
    await audit("community-reply");
    await first.getByRole("button", { name: /^עוד פעולות/ }).click();
    await first.getByRole("button", { name: "דיווח למנהל" }).click();
    await audit("community-report");
    await open(page, "/notifications");
    await page.getByText("אילו התראות לקבל").click();
    await audit("notifications");
    await page.getByRole("banner").getByRole("button", { name: /^התראות/ }).click();
    await page.getByRole("dialog", { name: "התראות" }).getByRole("listitem").or(page.getByText("אין התראות. כאן")).first().waitFor();
    await audit("notifications-panel");
  }],
  // The final-project course, as a free user: units 0–1 are open, the rest shows the course's paywall.
  ["course", async (page, audit, mobile) => {
    await open(page, "/tracks/final-project");
    await audit("course-track");
    await open(page, "/tracks/final-project/loads/product");
    await audit("course-lesson");
    await open(page, "/tracks/final-project/loads/hard-case");
    await page.getByRole("button", { name: /^הכול יעלה/ }).click();
    await audit("course-predict");
    const table = page.getByRole("region", { name: "טבלת העומסים" });
    const cell = (field) => table.locator(`[data-col="${field}"]:visible`).first();
    if (mobile) await table.getByRole("button", { name: "+ צרכן" }).first().click();
    await cell("name").fill("מדחס");
    await cell("ratedPowerKw").fill("75");
    await cell("efficiency").fill("0"); // out of range on purpose
    await cell("efficiency").blur();
    await audit("course-load-error");
    await cell("efficiency").fill("0.945");
    await cell("powerFactor").fill("0.86");
    await cell("demandFactor").fill("0.8");
    await audit("course-load-ask");
    await table.getByLabel(/השורה הראשונה מלאה/).fill("133.2");
    await table.getByRole("button", { name: "בדיקה" }).click();
    await table.locator('[data-save-state="saved"]').waitFor();
    await audit("course-load-table");
    await table.getByRole("button", { name: /^פעולות: / }).first().click();
    await audit("course-load-menu");
    await page.keyboard.press("Escape");
    if (mobile) {
      await page.getByRole("button", { name: /^תיק הפרויקט/ }).click();
      await page.getByRole("dialog", { name: "תיק הפרויקט שלי" }).waitFor();
    } else await page.getByRole("navigation", { name: "מיקום בקורס" }).getByRole("button").click();
    await audit("course-file-panel");
    if (mobile) await page.keyboard.press("Escape");
    await table.getByRole("button", { name: "מפעל הדוגמה" }).click();
    await audit("course-load-example");
    await open(page, "/tracks/final-project/loads/review");
    await page.getByRole("button", { name: /הספק מדומה של הלוח/ }).click();
    await page.getByRole("button", { name: "111 A" }).click();
    await page.getByRole("button", { name: "עניתי, להציג נקודות לתשובה" }).click();
    await audit("course-review");
    await open(page, "/my-project");
    await audit("course-my-project");
    await open(page, "/my-project/print");
    await audit("course-print");
    await open(page, "/tracks/final-project/circuit-card/hard-case-voltage-drop");
    await audit("course-paywall");
  }],
  ["dashboard", async (page, audit) => {
    await open(page, "/dashboard");
    await audit("dashboard");
  }],
  ["license-exam", async (page, audit, mobile) => {
    await open(page, "/license-exam/exam");
    await audit("exam-setup");
    await page.getByRole("button", { name: "התחלת בחינה" }).click();
    await page.getByText(/שאלה 1 מתוך/).waitFor();
    await page.getByRole("list", { name: "תשובות" }).getByRole("button").first().click();
    await audit("exam-running");
    if (mobile) {
      await page.getByRole("button", { name: /סקירה/ }).click();
      await page.getByRole("dialog").waitFor();
      await audit("exam-overview-sheet");
      await page.getByRole("dialog").getByRole("button", { name: "הגשת הבחינה" }).click();
    } else {
      await page.getByRole("complementary").getByRole("button", { name: "הגשת הבחינה" }).click();
    }
    await page.getByRole("dialog", { name: "להגיש את הבחינה?" }).waitFor();
    await audit("exam-submit-dialog");
    await page.getByRole("button", { name: "הגשה סופית" }).click();
    await page.getByRole("button", { name: "בחינה חדשה" }).waitFor({ timeout: 30_000 });
    await audit("exam-results");

    await open(page, "/license-exam/practice");
    await audit("practice-setup");
    await page.getByRole("button", { name: "התחלת תרגול" }).click();
    await page.getByRole("list", { name: "תשובות" }).waitFor();
    await audit("practice-question");
    await page.getByRole("list", { name: "תשובות" }).getByRole("button").first().click();
    await audit("practice-answered");

    await open(page, "/license-exam/browse");
    await audit("browse");
    await open(page, "/license-exam/q/12");
    await audit("question-page");
  }],
];

async function open(page, path) {
  const res = await page.goto(BASE + path, { waitUntil: "load" });
  await page.waitForLoadState("networkidle").catch(() => {});
  return res;
}

async function runAxe(page) {
  if (!(await page.evaluate(() => "axe" in window))) await page.addScriptTag({ content: axeSource });
  return page.evaluate(
    ([tags, extra]) =>
      // the Next.js dev overlay is not part of the site
      window.axe.run({ exclude: [["nextjs-portal"]] }, { runOnly: { type: "tag", values: tags }, rules: Object.fromEntries(extra.map((r) => [r, { enabled: true }])), resultTypes: ["violations"] }),
    [TAGS, EXTRA_RULES],
  );
}

/** Pages only a subscriber can open. They run as the dev user in A11Y_PRO_EMAIL. */
const PRO_FLOWS = [
  ["course-pro", async (page, audit) => {
    await open(page, "/courses/building-maintenance");
    await audit("course-pro");
  }],
  // A track made of a course app; it needs an admin while the track is not public.
  ["course-player", async (page, audit, mobile) => {
    await open(page, "/tracks/building-maintenance");
    await audit("course-player-track");
    await open(page, "/tracks/building-maintenance/ch-6/s-1");
    await page.frameLocator("iframe").locator("#nextBtn").waitFor();
    await audit("course-player-lesson");
    if (!mobile) return;
    await page.getByRole("button", { name: "תוכן", exact: true }).click();
    await page.getByRole("dialog", { name: "תוכן" }).waitFor();
    await audit("course-player-list");
  }],
  ["course-app", async (page, audit) => {
    await open(page, "/course-app/building-maintenance/index.html");
    if (!new URL(page.url()).pathname.startsWith("/course-app/")) throw new Error("the user in A11Y_PRO_EMAIL has no Pro subscription");
    await page.waitForSelector("#main h1");
    await audit("course-app");
    await page.goto(`${BASE}/course-app/building-maintenance/index.html#/ch/1`);
    await page.waitForSelector("#main h1");
    await audit("course-app-chapter");
  }],
];

// a fresh dev user per run: repeated runs would otherwise use up one user's daily content budget (lib/contentGuard.ts)
async function signIn(page, email = `a11y-${Date.now()}@example.com`) {
  await open(page, "/login");
  const form = page.locator("form", { has: page.locator('input[name="provider"][value="dev"]') });
  if (!(await form.count())) return false;
  await form.locator('input[type="email"]').fill(email);
  await Promise.all([page.waitForURL((u) => !u.pathname.startsWith("/login")), form.getByRole("button").click()]);
  return true;
}

const only = typeof args.only === "string" ? args.only.split(",") : null;
const want = (name) => !only || only.some((o) => name.startsWith(o));

const results = []; // { variant, name, violations: [{ id, impact, nodes: [targets] }] }
const browser = await chromium.launch();
let failed = false;
try {
  for (const variant of variantNames) {
    const mobile = variant.startsWith("mobile");
    const context = await browser.newContext({ ...VARIANTS[variant], locale: "he-IL" });
    let page = await context.newPage();
    const audit = async (name) => {
      await page.waitForTimeout(400); // let CSS transitions settle, or axe measures colours mid-fade
      const { violations } = await runAxe(page);
      const v = violations.map((x) => ({ id: x.id, impact: x.impact, help: x.help, nodes: x.nodes.map((n) => ({ target: n.target.join(" "), summary: n.failureSummary })) }));
      results.push({ variant, name, violations: v });
      if (v.length) failed = true;
      const count = v.reduce((s, x) => s + x.nodes.length, 0);
      console.log(`${v.length ? "✗" : "✓"} ${variant.padEnd(13)} ${name.padEnd(22)} ${v.length ? `${v.length} rules, ${count} nodes: ${v.map((x) => x.id).join(", ")}` : "ok"}`);
      if (args.verbose) for (const x of v) for (const n of x.nodes.slice(0, 5)) console.log(`    ${x.id}: ${n.target}\n      ${n.summary?.split("\n").slice(0, 3).join(" | ")}`);
    };
    for (const [name, path] of PAGES) {
      if (!want(name)) continue;
      await open(page, path);
      await audit(name);
    }
    if (FLOWS.some(([n]) => want(n))) {
      if (await signIn(page)) {
        for (const [name, flow] of FLOWS) {
          if (!want(name)) continue;
          try {
            await flow(page, audit, mobile);
          } catch (e) {
            failed = true;
            console.log(`✗ ${variant.padEnd(13)} ${name.padEnd(22)} flow error: ${e.message.split("\n")[0]}`);
          }
        }
      } else console.warn(`! ${variant}: dev login is off (AUTH_DEV_LOGIN), signed-in routes skipped`);
    }
    await context.close();
    if (PRO_FLOWS.some(([n]) => want(n))) {
      const pro = await browser.newContext({ ...VARIANTS[variant], locale: "he-IL" });
      page = await pro.newPage();
      if (!process.env.A11Y_PRO_EMAIL) console.warn(`! ${variant}: A11Y_PRO_EMAIL is not set, subscribers' routes skipped`);
      else if (await signIn(page, process.env.A11Y_PRO_EMAIL)) {
        for (const [name, flow] of PRO_FLOWS) {
          if (!want(name)) continue;
          try {
            await flow(page, audit, mobile);
          } catch (e) {
            failed = true;
            console.log(`✗ ${variant.padEnd(13)} ${name.padEnd(22)} flow error: ${e.message.split("\n")[0]}`);
          }
        }
      } else console.warn(`! ${variant}: dev login is off (AUTH_DEV_LOGIN), subscribers' routes skipped`);
      await pro.close();
    }
  }
} finally {
  await browser.close();
}

if (typeof args.json === "string") writeFileSync(args.json, JSON.stringify(results, null, 2));
const total = results.reduce((s, r) => s + r.violations.length, 0);
console.log(`\n${results.length} checks, ${total} rule violations`);
process.exit(failed ? 1 : 0);
