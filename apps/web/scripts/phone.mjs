#!/usr/bin/env node
/**
 * Phone check of the final-project course: nothing floats over the lesson, a field or message that matters is not
 * behind the bars, and no field is small enough for Safari to zoom into. Exits with 1 when a check fails.
 *
 *   pnpm --filter @electricademy/web test:phone                 # against http://localhost:3000, with AUTH_DEV_LOGIN=true
 *   PHONE_BASE_URL=https://preview.example PHONE_LOGIN_CODE=... pnpm --filter @electricademy/web test:phone
 *   ... test:phone -- --shots=/tmp/shots                        # also saves screenshots
 *
 * Needs a running site with a seeded database. The dev login has no access to the paid circuit card, so that part
 * runs only with PHONE_LOGIN_CODE (a site with PREVIEW_LOGIN_CODE). The learner's own table is not touched.
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const BASE = (process.env.PHONE_BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const CODE = process.env.PHONE_LOGIN_CODE;
const shots = process.argv.find((a) => a.startsWith("--shots="))?.slice(8);
if (shots) mkdirSync(shots, { recursive: true });
const SIZES = [
  { width: 320, height: 568 },
  { width: 375, height: 560 },
  { width: 390, height: 664 },
  { width: 844, height: 340 },
  { width: 820, height: 1100 },
];
const TABLE = "/tracks/final-project/loads/hard-case";
const CARD = "/tracks/final-project/circuit-card/hard-case-voltage-drop";

/** In the page: is the element whole on the screen, with nothing over it? Returns what is wrong, or null. */
function covered(el) {
  const r = el.getBoundingClientRect();
  if (r.top < 0 || r.bottom > innerHeight + 0.5) return `off screen (${Math.round(r.top)} to ${Math.round(r.bottom)} of ${innerHeight})`;
  for (const [x, y] of [[0.5, 0.5], [0.05, 0.15], [0.95, 0.15], [0.05, 0.85], [0.95, 0.85]]) {
    const top = document.elementFromPoint(r.left + r.width * x, r.top + r.height * y);
    if (top && !el.contains(top) && !top.contains(el)) return `under <${top.tagName.toLowerCase()}> "${top.textContent.trim().slice(0, 30)}"`;
  }
  return null;
}

async function run(browser, size) {
  const name = `${size.width}x${size.height}`;
  const failures = [];
  const check = (what, problem) => {
    if (problem) failures.push(what);
    console.log(`${problem ? "✗" : "✓"} ${name.padEnd(8)} ${what}${problem ? `: ${problem}` : ""}`);
  };
  const context = await browser.newContext({ viewport: size, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: "he-IL" });
  const page = await context.newPage();
  const shot = async (n) => shots && page.screenshot({ path: `${shots}/${name}-${n}.png` });
  const settle = () => page.waitForTimeout(250);
  const open = (path) => page.goto(BASE + path, { waitUntil: "networkidle" });

  const layout = async (where) => {
    check(
      `${where}: nothing floats over the page`,
      await page.evaluate(() => {
        const fixed = [...document.querySelectorAll("body *")].filter((e) => getComputedStyle(e).position === "fixed" && e.getClientRects().length > 0 && !e.closest("dialog") && !e.matches("nav[data-site-chrome], .sr-only"));
        return fixed.map((e) => e.textContent.trim().slice(0, 40)).join(" | ") || null;
      }),
    );
    check(`${where}: no sideways scrolling`, await page.evaluate(() => (document.documentElement.scrollWidth > innerWidth ? `${document.documentElement.scrollWidth}px wide` : null)));
    check(
      `${where}: text of 16px or more in every field`,
      await page.evaluate(() => {
        const small = [...document.querySelectorAll("main :is(input:not([type=checkbox], [type=radio], [type=hidden]), select, textarea)")].filter((e) => e.getClientRects().length > 0 && parseFloat(getComputedStyle(e).fontSize) < 16);
        return small.map((e) => e.id || e.getAttribute("aria-label")).join(", ") || null;
      }),
    );
  };
  const seen = async (what, locator) => check(what, (await locator.count()) === 1 ? await locator.evaluate(covered) : `${await locator.count()} on the page`);

  await open("/login");
  await page.getByRole("button", { name: "דחיית הכל" }).click();
  const form = page.locator("form", { has: page.locator(`input[name="provider"][value="${CODE ? "preview" : "dev"}"]`) });
  await form.locator("input[type=email]").fill(`phone-${name}-${Date.now()}@example.com`);
  if (CODE) await form.locator("input[name=code]").fill(CODE);
  await Promise.all([page.waitForURL((u) => !u.pathname.startsWith("/login")), form.getByRole("button").click()]);

  /* The load table, on the example facility: a sandbox. */
  await open(TABLE);
  const table = page.getByRole("region", { name: "טבלת העומסים" });
  const notice = table.locator("[data-notice]:visible");
  const rows = table.locator("[data-open-row]:visible");
  const undo = async (what) => {
    await notice.getByRole("button", { name: "ביטול" }).tap();
    await settle();
    check(`${what}: undoing keeps the focus in the table`, (await table.evaluate((el) => el.contains(document.activeElement))) ? null : "it is lost");
    check(`${what}: undone, and the message is gone`, (await notice.count()) ? "still there" : null);
  };
  await table.getByRole("button", { name: "מפעל הדוגמה" }).tap();
  await rows.nth(1).tap();
  await settle();
  await layout("table");
  await shot("row");
  const fields = table.locator("[data-row-of]:visible [data-col]");
  let hidden = "";
  for (let i = 0; i < (await fields.count()); i++) {
    await fields.nth(i).focus();
    hidden ||= (await fields.nth(i).evaluate(covered)) ?? "";
  }
  check("table: a focused field is in view", hidden || null);

  const action = async (item) => {
    await table.getByRole("button", { name: /^פעולות: / }).first().tap();
    if (item === "העברה") await page.locator("[popover] select").selectOption({ index: 2 });
    await page.locator("[popover]").getByRole("button", { name: item, exact: true }).tap();
    await settle();
  };
  await action("סגירה");
  check("row menu: closes", (await page.locator("[popover]").count()) ? "still open" : null);
  const before = await rows.count();
  await action("מחיקה");
  await seen("row deleted: the message", notice);
  await shot("deleted");
  await undo("row deleted");
  check("row deleted: the row is back", (await rows.count()) + (await table.locator("[data-row-of]:visible").count()) === before + 1 ? null : "missing");
  if (!(await table.locator("[data-row-of]:visible").count())) await rows.nth(1).tap();
  await action("העברה");
  await seen("row moved: the message", notice);
  await undo("row moved");
  if (!(await table.locator("[data-row-of]:visible").count())) await rows.nth(1).tap();
  await fields.first().evaluate((el) => {
    const data = new DataTransfer();
    data.setData("text/plain", "צרכן\tכמות\nמשאבה א\t1\nמשאבה ב\t2");
    el.focus();
    el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  });
  await settle();
  await seen("paste: the message", notice);
  await shot("pasted");
  // In the name: a changed number may add a line to the totals above, which moves the field too.
  const top = () => fields.first().evaluate((el) => Math.round(el.getBoundingClientRect().top));
  await fields.first().focus();
  const was = await top();
  await page.keyboard.type("1");
  await settle();
  check("paste: the field stays in place while typing", Math.abs((await top()) - was) > 2 ? `moved ${(await top()) - was}px` : null);
  check("paste: typing ends the message", (await notice.count()) ? "still there" : null);
  await table.getByRole("button", { name: "מחיקת הלוח" }).last().tap();
  await settle();
  await seen("panel deleted: the message", notice);
  await undo("panel deleted");

  const file = page.getByRole("navigation", { name: "מיקום בקורס" }).getByRole("button", { name: /^תיק הפרויקט/ });
  await page.locator("article").evaluate((el) => el.scrollIntoView({ block: "end" }));
  await seen("project file: its button at the end of the lesson", file);
  await file.tap();
  await page.getByRole("dialog", { name: "תיק הפרויקט שלי" }).waitFor();
  await shot("file");
  await page.getByRole("button", { name: "סגירה", exact: true }).tap();
  await settle();
  check("project file: the focus is back on its button", (await file.evaluate((el) => el === document.activeElement)) ? null : "it is not");

  /* The circuit card. */
  if (CODE) {
    await open(CARD);
    const card = page.getByRole("region", { name: "כרטיס מעגל" });
    await card.getByRole("button", { name: /^דוגמה/ }).tap();
    await settle();
    await layout("circuit card");
    await seen("circuit card: the verdicts", page.locator("[data-verdict-strip]"));
    const inputs = card.locator(":is(input, select, textarea):visible:enabled");
    let under = "";
    for (let i = 0; i < (await inputs.count()); i++) {
      await inputs.nth(i).focus();
      under ||= (await inputs.nth(i).evaluate(covered)) ?? "";
    }
    check("circuit card: a focused field is in view", under || null);
    await shot("card");
  } else console.log(`! ${name}: no PHONE_LOGIN_CODE, the circuit card was not checked`);
  await context.close();
  return failures.length;
}

const browser = await chromium.launch();
try {
  const results = await Promise.all(SIZES.map((s) => run(browser, s).catch((e) => (console.log(`✗ ${s.width}x${s.height} stopped: ${e.message.split("\n").slice(0, 3).join(" ")}`), 1))));
  const failed = results.reduce((a, b) => a + b, 0);
  console.log(failed ? `\n${failed} failed` : "\nAll passed");
  process.exitCode = failed ? 1 : 0;
} finally {
  await browser.close();
}
