# Plan: Email/password auth + customer/admin route protection (Better Auth)

## Context
Atelier Store already has Better Auth wired but inert: `src/lib/auth/index.ts` has the Drizzle adapter (`pg`, neon-http `db`) and `nextCookies()`, the handler is mounted at `src/app/api/auth/[...all]/route.ts`, and `src/lib/auth/client.ts` exists. No sign-in method is enabled, no auth tables exist (schema barrel has `export * from "./auth"` commented out, only `drizzle/0000_catalog.sql` exists), and there are no `/account`, `/admin`, or sign-in pages, though the header already links to `/account`. Goal: a focused v1 with sign up, sign in, sign out, persistent DB sessions, protected `/account`, and an admin role guarding `/admin`. Out of scope: social login, password reset, email verification, 2FA, profile editing.

Constraints that shape the design:
- **`cacheComponents` is on.** Reading `headers()`/`cookies()` outside `<Suspense>` is a build error, and an `await` at a layout's top level holds the whole segment. So session reads sit in a component behind a Suspense boundary (per `node_modules/next/dist/docs/01-app/02-guides/authentication-with-cache-components.md`).
- **neon-http has no transactions.** The Drizzle adapter's `transaction` option defaults to `false` (checked in `@better-auth/drizzle-adapter`). Keep it that way.
- No `server-only` in auth/db/env modules (CLAUDE.md).
- Next 16 uses `proxy.ts`, not `middleware.ts`. Use it only for an optimistic cookie check, never as the real authorization.

## 1. Database changes
1. Edit `src/lib/auth/index.ts` (section 2) first, so the CLI sees `role`.
2. Run `npm run auth:generate`. It writes `src/db/schema/auth.ts` with `user`, `session`, `account`, `verification`. `user.role` is `text`, not null, default `'customer'`.
3. Hand-add a CHECK to `user` in the generated file: `role IN ('customer','admin')`. This follows the repo's "keep invariants as DB CHECK constraints" rule. Add a header comment that says to re-apply it if the file is regenerated.
4. Uncomment `export * from "./auth";` in `src/db/schema/index.ts`.
5. Run `npm run db:generate -- --name auth`. Review and commit `drizzle/0001_auth.sql` with its `meta/`, then run `npm run db:migrate`. Don't use `db:push`.

`verification` stays even though nothing uses it yet, because Better Auth's core expects it. Sessions live in the DB (no secondary storage), which is what makes them persistent.

## 2. Better Auth configuration (`src/lib/auth/index.ts`)
```ts
export const auth = betterAuth({
  appName: "Atelier Store",
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg" }),   // transaction: false (neon-http)
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    autoSignIn: true,              // sign-up creates a session immediately
    // no requireEmailVerification / sendResetPassword in v1
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,  // 30 days
    updateAge: 60 * 60 * 24,       // slide expiry at most once a day
    cookieCache: { enabled: true, maxAge: 60 * 5 },  // spares a DB hit on most reads
  },
  user: {
    additionalFields: {
      role: { type: "string", required: false, defaultValue: "customer", input: false },
    },
  },
  plugins: [nextCookies()],        // still last
});
export type Session = typeof auth.$Infer.Session;  // session.user.role is typed
```
- `input: false` stops a sign-up body from setting `role` (this gets tested).
- I'm using `additionalFields` instead of the `admin` plugin on purpose. The plugin also adds ban and impersonation columns and endpoints, which is more than v1 needs. Switching later is an easy migration because it uses the same `role` column.
- Better Auth's built-in rate limiting is on by default in production (memory store). Fine for v1; note it in the README as per-instance.
- `env.ts` and `.env.example` need no changes.
- Client (`src/lib/auth/client.ts`): add `inferAdditionalFields<typeof auth>()` from `better-auth/client/plugins` so client session types include `role` (import the auth type only).

## 3. Server-side session handling (new `src/lib/auth/session.ts`)
```ts
export const getSession = cache(async () =>
  auth.api.getSession({ headers: await headers() }));   // React cache: one read per request

export async function requireUser(returnTo: string) {
  const s = await getSession();
  if (!s) redirect(`/sign-in?next=${encodeURIComponent(returnTo)}`);
  return s;
}

export async function requireAdmin() {
  const s = await auth.api.getSession({
    headers: await headers(), query: { disableCookieCache: true } });  // fresh role from DB
  if (!s) redirect("/sign-in?next=/admin");
  if (s.user.role !== "admin") notFound();   // don't reveal /admin exists
  return s;
}
```
- I'm using React `cache()`, not `'use cache: private'`. The private cache keeps the user in the browser for about 5 minutes, which would show stale signed-in UI after sign-out.
- `safeNext(next)` helper: accept only paths that start with `/` and not `//`, otherwise fall back to `/account`. This prevents open redirects.

**Auth actions** (`src/app/(auth)/actions.ts`, `'use server'`): `signUp`, `signIn` and `signOut` call `auth.api.signUpEmail` / `signInEmail` / `signOut({ headers })`. `nextCookies()` applies the Set-Cookie. Each action validates FormData with Zod (name, email, password ≥ 8), maps `APIError` to a generic form error ("Invalid email or password"), then calls `redirect(safeNext(next))`. Forms use `useActionState`, so they also work without client JS, like the existing header.

**Pages:**
- `src/app/(auth)/sign-in/page.tsx` and `sign-up/page.tsx`: forms in the site's existing style (use the `build-ui` skill when implementing). Each links to the other and carries `next`. A small Suspense'd check redirects already-signed-in users to `/account`.
- Sign out: a `<form action={signOut}>` button on the account page.

## 4. Customer route protection
- **`src/proxy.ts`** (optimistic, cookie-only, no DB): matcher `["/account/:path*", "/admin/:path*"]`. If `getSessionCookie(request)` from `better-auth/cookies` is missing, redirect to `/sign-in?next=<path>`. This is only for fast redirects and doesn't count as protection.
- **`src/app/account/layout.tsx`**: static shell (heading and nav) plus `<Suspense fallback={…}><AccountGate>{children}</AccountGate></Suspense>`. `AccountGate` awaits `requireUser("/account")` and then renders `children`, so every page under `/account` is protected by default.
- **`src/app/account/page.tsx`**: shows name, email and member-since from `getSession()` (already cached), plus the sign-out button. Nothing else.
- Rule for later: every Server Action or Route Handler that touches customer data calls `requireUser()` itself. Page guards don't protect actions.

## 5. Admin authorization
- **`src/app/admin/layout.tsx`**: same gate pattern with `requireAdmin()`, so every `/admin/**` page is covered.
- **`src/app/admin/page.tsx`**: a minimal placeholder ("Admin", signed in as …). No admin features yet.
- Rule: admin Server Actions call `requireAdmin()` first, then `revalidateTag("products")` after catalog writes (existing convention).
- **Making an admin**: sign-up can't do it. New script `src/db/scripts/make-admin.ts` uses its own neon client and relative imports, like the seed. It runs `UPDATE user SET role='admin' WHERE email=$1` and errors if no row matched. Add it to `package.json` as `"auth:make-admin": "tsx src/db/scripts/make-admin.ts"` and use it as `npm run auth:make-admin -- you@example.com`. Document it in CLAUDE.md Commands. Because `requireAdmin` skips the cookie cache, promotion and demotion take effect on the next request.

## Files
- Modified: `src/lib/auth/index.ts`, `src/lib/auth/client.ts`, `src/db/schema/index.ts`, `package.json`, `CLAUDE.md` (auth section and new command)
- Generated: `src/db/schema/auth.ts` (plus CHECK), `drizzle/0001_auth.sql`, `drizzle/meta/*`
- New: `src/lib/auth/session.ts`, `src/proxy.ts`, `src/app/(auth)/actions.ts`, `src/app/(auth)/sign-in/page.tsx`, `src/app/(auth)/sign-up/page.tsx` (plus small client form components), `src/app/account/layout.tsx`, `src/app/account/page.tsx`, `src/app/admin/layout.tsx`, `src/app/admin/page.tsx`, `src/db/scripts/make-admin.ts`

## 6. Verification
**Static:** `npm run typecheck`, `npm run lint`, `npm run build`. Under cacheComponents the build fails on any session read outside Suspense, so it also checks the boundaries.

**Smoke:** `npm run dev`, then `curl localhost:3000/api/auth/ok` should return `{"status":"ok"}`.

**Flow matrix** (curl with a cookie jar and an `Origin: http://localhost:3000` header, then the same flows in the browser):
| # | Scenario | Expected |
|---|---|---|
| 1 | Signed out, GET `/account` and `/admin` | 307 to `/sign-in?next=…` |
| 2 | Sign up via form | lands on `/account`; `user.role='customer'`; `session` row exists |
| 3 | POST `/api/auth/sign-up/email` with `"role":"admin"` in body | user created as `customer` (input:false holds) |
| 4 | Duplicate email / short password / wrong password | generic inline error, no session |
| 5 | Customer GET `/admin` | 404 |
| 6 | `npm run auth:make-admin -- email`, reload `/admin` | 200 admin page |
| 7 | Sign in with `?next=/admin` and with `?next=//evil.com` | first goes to `/admin`, second falls back to `/account` |
| 8 | Restart dev server and close/reopen browser | still signed in (persistent DB session, 30-day cookie) |
| 9 | Sign out | cookie cleared, `session` row deleted, `/account` redirects again, `get-session` returns `null` |
| 10 | Forged/garbage `better-auth.session_token` cookie | proxy lets it through, but the gate redirects to sign-in (proves the proxy isn't the real check) |
| 11 | Signed-in user visits `/sign-in` | redirected to `/account` |

Check DB state with `npm run db:studio`. There's no test runner, so this stays manual and curl-based for now. Adding Playwright for rows 1–9 would be a natural follow-up, but it isn't in this scope.
