/**
 * Plans and roles by hand, straight in the database: who holds Pro without having paid (the owner, testers,
 * guests), and who is an admin of the site (sees tracks, courses and articles that are not public yet).
 *
 *   node db/access.mjs list               every subscription that is active now, and the admins
 *   node db/access.mjs pro <email>        give the account the Pro plan
 *   node db/access.mjs revoke <email>     take a hand-given Pro plan back
 *   node db/access.mjs admin <email>      make the account an admin
 *   node db/access.mjs member <email>     make it an ordinary member again
 *
 * In production this file is bundled into the web image as db/access.mjs: run it inside the web container,
 * for example as a Coolify scheduled task that is executed once, or from the container's terminal.
 * Locally: pnpm --filter @electricademy/db access <command>.
 * The account must exist: the person signs in once first. Paid subscriptions are never touched.
 */
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import { givePro, isEmail, listActivePlans, listAdmins, revokePro, setRole } from "./plans";

const USAGE = "usage: access list | access pro <email> | access revoke <email> | access admin <email> | access member <email>";
const [command, email = ""] = process.argv.slice(2);

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
if (!["list", "pro", "revoke", "admin", "member"].includes(command ?? "") || (command !== "list" && !isEmail(email))) {
  console.error(USAGE);
  process.exit(2);
}

const client = postgres(url, { max: 1, onnotice: () => {} });
const db = drizzle(client, { schema });
let code = 0;
try {
  if (command === "list") {
    const rows = await listActivePlans(db);
    for (const r of rows) console.log(`${r.email ?? "(no email)"}  ${r.plan}  ${r.status}  ${r.provider}  since ${r.since.toISOString().slice(0, 10)}`);
    console.log(`${rows.length} active`);
    for (const a of await listAdmins(db)) console.log(`${a.email ?? "(no email)"}  admin`);
  } else if (command === "pro") {
    const result = await givePro(db, email);
    if (result === "no-account") {
      console.error(`No account with the address ${email}. The person has to sign in once first.`);
      code = 1;
    } else console.log(result === "given" ? `${email} now has the Pro plan.` : `${email} already has the Pro plan.`);
  } else if (command === "admin" || command === "member") {
    if (await setRole(db, email, command)) console.log(`${email} is now ${command === "admin" ? "an admin" : "an ordinary member"}.`);
    else {
      console.error(`No account with the address ${email}. The person has to sign in once first.`);
      code = 1;
    }
  } else {
    const cancelled = await revokePro(db, email);
    if (cancelled === null) {
      console.error(`No account with the address ${email}.`);
      code = 1;
    } else console.log(cancelled ? `The hand-given Pro plan of ${email} was cancelled.` : `${email} holds no hand-given Pro plan.`);
  }
} finally {
  await client.end();
}
process.exit(code);
