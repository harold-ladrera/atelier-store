// Promote an existing user to admin: `npm run auth:make-admin -- someone@example.com`
// Pass `--revoke` to demote back to customer. Like the seed, this uses relative
// imports and its own client so it doesn't need the app's full env.
import { neon } from "@neondatabase/serverless";
import { config } from "dotenv";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import { user } from "../schema";

config({ path: [".env.local", ".env"], quiet: true });

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set");
}

const args = process.argv.slice(2);
const revoke = args.includes("--revoke");
const email = args.find((a) => !a.startsWith("--"))?.trim().toLowerCase();

if (!email) {
  console.error("Usage: npm run auth:make-admin -- <email> [--revoke]");
  process.exit(1);
}

const db = drizzle({ client: neon(process.env.DATABASE_URL), casing: "snake_case" });
const role = revoke ? "customer" : "admin";

async function main(email: string) {
  const updated = await db
    .update(user)
    .set({ role })
    .where(eq(user.email, email))
    .returning({ email: user.email });

  if (updated.length === 0) {
    console.error(`No user with email ${email}. They need to sign up first.`);
    process.exit(1);
  }
  console.log(`${updated[0].email} is now ${role}.`);
}

main(email).catch((error) => {
  console.error(error);
  process.exit(1);
});
