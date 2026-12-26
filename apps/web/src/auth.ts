import { createHash, timingSafeEqual } from "node:crypto";
import NextAuth, { type NextAuthConfig, type Profile } from "next-auth";
import type { Provider } from "next-auth/providers";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { and, eq, sql } from "drizzle-orm";
import { accounts, entitlements, getDb, sessions, users, verificationTokens } from "@electricademy/db";
import { emailLoginEnabled, redeemLoginCode } from "@/lib/loginCode";

/** Development-only passwordless login. Never active in production builds. */
export const devLoginEnabled = process.env.AUTH_DEV_LOGIN === "true" && process.env.NODE_ENV !== "production";

/**
 * Sign-in for the testers of a preview site: an email and a shared secret code, for sites that have no
 * other provider. On only when PREVIEW_LOGIN_CODE is set (16 characters or more). The email is not
 * verified, so never set it on a site with real accounts.
 */
const previewCode = process.env.PREVIEW_LOGIN_CODE ?? "";
export const previewLoginEnabled = previewCode.length >= 16;

const digest = (s: string) => createHash("sha256").update(s).digest();

async function findOrCreateUser(rawEmail: unknown) {
  const email = String(rawEmail ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return null;
  const db = getDb();
  const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (existing) return existing;
  const [created] = await db.insert(users).values({ email, name: email.split("@")[0] }).returning();
  return created ?? null;
}

function providers(): Provider[] {
  const list: Provider[] = [];
  if (process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET) {
    // An account that was opened with an email code is joined by the Google account of the same address. That is safe
    // only while every address in the user table is verified, so not beside the logins that do not verify it.
    // mayJoinByEmail() below refuses the addresses that Google does not vouch for.
    list.push(Google({ allowDangerousEmailAccountLinking: !devLoginEnabled && !previewLoginEnabled }));
  }
  if (emailLoginEnabled) {
    list.push(
      Credentials({
        id: "email-code",
        name: "Email code",
        credentials: { id: {}, email: { type: "email" }, code: {} },
        authorize: (credentials) => redeemLoginCode(credentials),
      }),
    );
  }
  if (devLoginEnabled) {
    list.push(
      Credentials({
        id: "dev",
        name: "Dev login",
        credentials: { email: { label: "Email", type: "email" } },
        authorize: (credentials) => findOrCreateUser(credentials?.email),
      }),
    );
  }
  if (previewLoginEnabled) {
    list.push(
      Credentials({
        id: "preview",
        name: "Preview login",
        credentials: { email: { label: "Email", type: "email" }, code: { label: "Code", type: "password" } },
        async authorize(credentials) {
          if (!timingSafeEqual(digest(String(credentials?.code ?? "").trim()), digest(previewCode))) return null;
          const user = await findOrCreateUser(credentials?.email);
          // Testers get the final-project course, which is what a preview site is for.
          if (user) await getDb().insert(entitlements).values({ userId: user.id, feature: "final_project", source: "preview" }).onConflictDoNothing();
          return user;
        },
      }),
    );
  }
  return list;
}

export const enabledProviders = {
  google: Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET),
  email: emailLoginEnabled,
  dev: devLoginEnabled,
  preview: previewLoginEnabled,
};

/**
 * May this Google account sign in, when the site has an account with its address that it is not linked to yet?
 * Google vouches for who holds an address now only for Gmail and for its organizations' domains (`hd`);
 * anyone else proves it with a code first.
 */
async function mayJoinByEmail(googleId: string, profile: Profile): Promise<boolean> {
  const email = profile.email?.toLowerCase() ?? "";
  if (!email || profile.email_verified !== true) return false;
  if (email.endsWith("@gmail.com") || profile.hd) return true;
  const db = getDb();
  const [linked] = await db.select({ id: accounts.userId }).from(accounts).where(and(eq(accounts.provider, "google"), eq(accounts.providerAccountId, googleId))).limit(1);
  if (linked) return true;
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(sql`lower(${users.email})`, email)).limit(1);
  return !existing;
}

// Lazy config so that building the app does not require a database connection.
export const { handlers, auth, signIn, signOut } = NextAuth((): NextAuthConfig => ({
  adapter: DrizzleAdapter(getDb(), {
    usersTable: users,
    accountsTable: accounts,
    sessionsTable: sessions,
    verificationTokensTable: verificationTokens,
  }),
  // JWT sessions are required for the credentials (dev) provider and keep requests DB-free.
  session: { strategy: "jwt" },
  providers: providers(),
  pages: { signIn: "/login" },
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== "google") return true;
      return (await mayJoinByEmail(account.providerAccountId, profile ?? {})) || "/login?error=use-code";
    },
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      return session;
    },
  },
}));
