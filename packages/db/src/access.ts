/**
 * Plans by hand, straight in the database: who holds Pro without having paid (the owner, testers, guests).
 *
 *   node db/access.mjs list               every subscription that is active now
 *   node db/access.mjs pro <email>        give the account the Pro plan
 *   node db/access.mjs revoke <email>     take a hand-given Pro plan back
 *
 * In production this file is bundled into the web image as db/access.mjs: run it inside the web container,
 * for example as a Coolify scheduled task that is executed once, or from the container's terminal.
 * Locally: pnpm --filter @electricademy/db access <command>.
 * The account must exist: the person signs in once first. Paid subscriptions are never touched.
 */
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import { givePro, isEmail, listActivePlans, revokePro } from "./plans";

const USAGE = "usage: access list | access pro <email> | access revoke <email>";
const [command, email = ""] = process.argv.slice(2);

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
if (!["list", "pro", "revoke"].includes(command ?? "") || (command !== "list" && !isEmail(email))) {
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
  } else if (command === "pro") {
    const result = await givePro(db, email);
    if (result === "no-account") {
      console.error(`No account with the address ${email}. The person has to sign in once first.`);
      code = 1;
    } else console.log(result === "given" ? `${email} now has the Pro plan.` : `${email} already has the Pro plan.`);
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
