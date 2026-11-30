// Server-side session access (the auth Data Access Layer).
// Every caller must sit behind a <Suspense> boundary: these read request
// headers, which can't be prerendered with Cache Components.
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { auth } from "./index";

/**
 * Waits for the request and reads its headers. `connection()` keeps session
 * checks out of runtime prerenders: Better Auth compares expiry against the
 * current time, which Cache Components only allows at request time.
 */
async function requestHeaders() {
  await connection();
  return headers();
}

/** The current session or null. Deduped per request; may come from the 5-minute cookie cache. */
export const getSession = cache(async () => auth.api.getSession({ headers: await requestHeaders() }));

/** The current session, or redirect to sign-in and come back to `returnTo` afterwards. */
export async function requireUser(returnTo: string) {
  const session = await getSession();
  if (!session) redirect(`/sign-in?next=${encodeURIComponent(safeNext(returnTo))}`);
  return session;
}

/**
 * The current session if the user is an admin. Bypasses the cookie cache so a
 * role change takes effect on the next request. Non-admins get a 404 so the
 * admin area isn't advertised.
 */
export const requireAdmin = cache(async () => {
  const session = await auth.api.getSession({
    headers: await requestHeaders(),
    query: { disableCookieCache: true },
  });
  if (!session) redirect("/sign-in?next=/admin");
  if (session.user.role !== "admin") notFound();
  return session;
});

/** Only same-origin relative paths; anything else (`//evil.com`, `https://…`) falls back. */
export function safeNext(next: unknown, fallback = "/account"): string {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return fallback;
  }
  return next;
}
