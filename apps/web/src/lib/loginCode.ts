import "server-only";
import { createHmac, randomInt, randomUUID } from "node:crypto";
import { lookup } from "node:dns/promises";
import nodemailer from "nodemailer";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { ipBucket } from "@electricademy/auth/content-guard";
import { getDb, users, verificationTokens } from "@electricademy/db";
import { requestIp, takeToken } from "./contentGuard";

/**
 * Sign-in and sign-up with a six-digit code sent by email (docs/ARCHITECTURE.md, "Auth and authorization").
 * A code belongs to one request (`id`, kept in a cookie of the browser that asked for it), so guesses made
 * elsewhere cannot use up its attempts. Only its hash is saved, as a row of verificationToken.
 */

export const emailLoginEnabled = Boolean(process.env.EMAIL_SERVER && process.env.EMAIL_FROM);

export const CODE_MINUTES = 10;
const ATTEMPTS = 5;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** Letters sent. The last one, for the whole site, guards the quota and the reputation of the mail service. */
const LIMITS = { emailPerHour: 5, ipPerHour: 20, sitePerDay: Number(process.env.EMAIL_CODES_PER_DAY) || 100 };

/** The address in the form it is saved and compared in, or null. */
export function normalizeEmail(typed: unknown): string | null {
  const email = String(typed ?? "").normalize("NFKC").trim().toLowerCase();
  // one plain address: nothing that a mail server could read as a list, a name or a quoted part
  return email.length <= 254 && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(email) ? email : null;
}

export function hashCode(id: string, email: string, code: string, secret = process.env.AUTH_SECRET): string {
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return createHmac("sha256", secret).update(`login-code\n${id}\n${email}\n${code}`).digest("hex");
}

export function codeMail(code: string) {
  return {
    subject: `קוד הכניסה ל-Electricademy: ${code}`,
    text: `קוד הכניסה שלכם ל-Electricademy: ${code}\n\nהקוד תקף ל-${CODE_MINUTES} דקות. אל תמסרו אותו לאף אחד.\nאם לא ביקשתם להיכנס לאתר, אפשר להתעלם מההודעה.\n`,
    html: `<!doctype html><html lang="he" dir="rtl"><body style="margin:0;padding:24px;background:#f1f5f9;font-family:Arial,sans-serif;color:#0f172a">
<div dir="rtl" style="max-width:440px;margin:0 auto;padding:28px;background:#ffffff;border-radius:16px;text-align:right">
<p style="margin:0 0 20px;font-size:18px;font-weight:bold" dir="ltr">Electricademy</p>
<p style="margin:0 0 12px;font-size:16px">קוד הכניסה שלכם לאתר:</p>
<p style="margin:0 0 20px;padding:16px;background:#f1f5f9;border-radius:12px;text-align:center;font-size:32px;font-weight:bold;letter-spacing:8px" dir="ltr">${code}</p>
<p style="margin:0 0 8px;font-size:14px">הקוד תקף ל-${CODE_MINUTES} דקות. אל תמסרו אותו לאף אחד.</p>
<p style="margin:0;font-size:14px;color:#475569">אם לא ביקשתם להיכנס לאתר, אפשר להתעלם מההודעה.</p>
</div></body></html>`,
  };
}

/**
 * The mail server's address with its IPv4 in place of the name. Nodemailer picks at random between IPv4 and IPv6,
 * and the relay in our own network lets the site in only by its IPv4 address.
 */
export async function overIpv4(server: string): Promise<string> {
  const url = new URL(server);
  const found = await lookup(url.hostname, { family: 4 }).catch(() => null);
  if (!found || found.address === url.hostname) return server;
  // the certificate is still checked against the name
  if (!url.searchParams.has("servername")) url.searchParams.set("servername", url.hostname);
  url.hostname = found.address;
  return url.href;
}

export type SendResult = { id: string } | { error: string };

/** Sends a new code. The answer is the same whether or not the address has an account. */
export async function sendLoginCode(email: string): Promise<SendResult> {
  const now = new Date();
  const ip = await requestIp().catch(() => null);
  if (ip && !(await takeToken(`login:ip:${ipBucket(ip)}`, LIMITS.ipPerHour, now, HOUR)))
    return { error: "נשלחו הרבה קודים מהרשת שלכם. נסו שוב בעוד שעה." };
  if (!(await takeToken(`login:email:${email}`, LIMITS.emailPerHour, now, HOUR)))
    return { error: "כבר נשלחו כמה קודים לכתובת הזאת. בדקו גם בתיקיית הספאם, או נסו שוב בעוד שעה." };
  if (!(await takeToken("login:site", LIMITS.sitePerDay, now, DAY))) {
    console.error("[login-code] the site's daily limit of letters was reached");
    return { error: "אי אפשר לשלוח עכשיו קוד לאימייל. נסו להתחבר עם Google, או חזרו מחר." };
  }

  const id = randomUUID();
  const code = String(randomInt(1_000_000)).padStart(6, "0");
  const db = getDb();
  await db.delete(verificationTokens).where(lt(verificationTokens.expires, now));
  await db.insert(verificationTokens).values({ identifier: id, token: hashCode(id, email, code), expires: new Date(now.getTime() + CODE_MINUTES * MINUTE) });
  try {
    await nodemailer.createTransport(await overIpv4(process.env.EMAIL_SERVER ?? "")).sendMail({ from: process.env.EMAIL_FROM, to: { name: "", address: email }, ...codeMail(code) });
  } catch (error) {
    console.error("[login-code] could not send", error instanceof Error ? error.message : error);
    return { error: "השליחה לא הצליחה. בדקו את הכתובת ונסו שוב." };
  }
  return { id };
}

/** The account of a correct code, opened now if there is none. A code works once. null = wrong, expired or tried too often. */
export async function redeemLoginCode(input: { id?: unknown; email?: unknown; code?: unknown }) {
  const id = String(input.id ?? "");
  const email = normalizeEmail(input.email);
  const code = String(input.code ?? "").replace(/\D/g, "");
  if (!/^[0-9a-f-]{36}$/.test(id) || !email || code.length !== 6) return null;
  const now = new Date();
  if (!(await takeToken(`login:try:${id}`, ATTEMPTS, now, DAY))) return null;
  const db = getDb();
  const used = await db
    .delete(verificationTokens)
    .where(and(eq(verificationTokens.identifier, id), eq(verificationTokens.token, hashCode(id, email, code)), gt(verificationTokens.expires, now)))
    .returning({ id: verificationTokens.identifier });
  if (used.length === 0) return null;

  // the code proves that the address is theirs, so an account that was opened with Google is theirs too
  const find = () => db.select().from(users).where(eq(sql`lower(${users.email})`, email)).limit(1);
  let [user] = await find();
  if (!user) {
    // no name: the part before the @ would show part of the address to others
    await db.insert(users).values({ email, emailVerified: now }).onConflictDoNothing();
    [user] = await find();
  } else if (!user.emailVerified) await db.update(users).set({ emailVerified: now }).where(eq(users.id, user.id));
  return user ?? null;
}
