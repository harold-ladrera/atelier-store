import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";
import { env } from "@/lib/env";

export const auth = betterAuth({
  appName: "Atelier Store",
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg" }),
  // Sign-in methods and plugins are intentionally not configured yet.
  // nextCookies must stay last so cookies set in server actions are applied.
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
