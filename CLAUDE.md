# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Stack

Next.js 16.4 (App Router, React 19.3, TypeScript, Tailwind v4) · Better Auth · Drizzle ORM · Neon Postgres (serverless HTTP driver) · Zod 4.

Next.js here is newer than most training data — check `node_modules/next/dist/docs/` before using a Next API (see AGENTS.md). Notably `next.config.ts` enables `cacheComponents` and `partialPrefetching`, and route/layout props use the generated global types (e.g. `LayoutProps<"/">`) produced by `next typegen`.

## Commands

```bash
npm run dev          # dev server (Turbopack); also rewrites AGENTS.md
npm run build
npm run lint         # ESLint 9 flat config (next core-web-vitals + typescript)
npm run typecheck    # next typegen && tsc --noEmit
npm run db:generate  # create SQL migration in ./drizzle from schema changes
npm run db:migrate   # apply migrations
npm run db:push      # push schema directly (no migration file)
npm run db:studio
npm run db:seed      # idempotent catalog seed (src/db/seed), upserts on slug; stock is only set on insert
npm run auth:generate  # regenerate Better Auth tables -> src/db/schema/auth.ts (re-apply the hand edits noted at its top)
npm run auth:make-admin -- <email> [--revoke]  # promote an existing user to admin (or back to customer)
npm run orders:sweep   # return stock for stale pending orders whose session expired (never confirms payment; safe any time)
npm run check:admin    # static check: every admin page/action/route handler/data function calls requireAdmin()
npm run check:stock    # DB-level stock-write checks (node:assert) against TEST_DATABASE_URL, a throwaway Neon branch; refuses the main DB
stripe listen --forward-to localhost:3000/api/stripe/webhook   # local webhooks (Stripe CLI); put its whsec_ in .env.local
```

There is no test runner configured yet.

Setup: copy `.env.example` to `.env.local`, set `DATABASE_URL` (Neon **pooled** connection string), and generate `BETTER_AUTH_SECRET` with `npx auth secret`. For checkout, set `STRIPE_SECRET_KEY` (a sandbox restricted key `rk_test_…` with Checkout Sessions read/write) and `STRIPE_WEBHOOK_SECRET` (`whsec_…`). Both are optional in development (checkout reports itself unavailable) and required in production, so `next build` needs them, or placeholders, to collect page data.

## Architecture

- **Env** — `src/lib/env.ts` validates `process.env` with Zod at import time and throws on invalid values. Import `env` from `@/lib/env` instead of reading `process.env` directly. New env vars must be added to both the schema and `.env.example`.
- **Database** — `src/db/index.ts` exports a single Drizzle client `db` (neon-http, `casing: "snake_case"`) with the full schema attached. Define tables in camelCase TS under `src/db/schema/` and re-export them from `src/db/schema/index.ts` (the barrel is what both `db` and drizzle-kit see). `drizzle.config.ts` loads `.env.local` then `.env` and also uses `snake_case` casing — keep the two in sync.
- **Auth** — `src/lib/auth/index.ts` is the Better Auth server instance (Drizzle adapter, `pg`, no transactions on neon-http). Email/password only; DB-backed 30-day sessions with a 5-minute cookie cache. `nextCookies()` must remain the **last** plugin. `src/app/api/auth/[...all]/route.ts` mounts it; `src/lib/auth/client.ts` is the same-origin React client. After changing auth config/plugins, run `npm run auth:generate`, re-apply the hand edits noted at the top of `src/db/schema/auth.ts`, then generate/apply migrations.
  - **Roles**: `user.role` is `"customer"` (default) or `"admin"`, a Better Auth `additionalField` with `input: false` plus a DB CHECK. It is never settable from sign-up; use `npm run auth:make-admin`.
  - **Server-side access** goes through `src/lib/auth/session.ts`: `getSession()`, `requireUser(returnTo)`, `requireAdmin()` (bypasses the cookie cache; non-admins get `notFound()`), `safeNext()` for redirect targets. These read headers and call `connection()`, because Better Auth checks expiry against the clock, and Cache Components forbids that during (runtime) prerendering. So callers must be inside `<Suspense>`. For a UI hint only (e.g. which button to show), use the optimistic `getSessionCookie(headers)` the way `/bag` does, and let the action verify.
  - **Protection layers**: `src/proxy.ts` is an optimistic cookie-presence redirect only. The real gates are `src/app/account/layout.tsx` and `src/app/admin/layout.tsx`. Every page, Server Action and Route Handler that touches user or admin data must still call `requireUser`/`requireAdmin` itself.
  - **Admin area** (`src/app/admin`, plan in `_plans/admin-plan.md`): the layout renders the whole admin shell (breadcrumbs, `admin-nav.tsx`) *inside* the `requireAdmin()` gate, so non-admins never receive admin markup. Each page still calls `requireAdmin()` in its Suspense'd data component. Every admin Server Action and Route Handler starts with `await requireAdmin()`, and so does every exported function of a `src/lib/admin/*` module that imports `@/db`. `npm run check:admin` (`scripts/check-admin-guards.ts`) fails if any of these is missing. Run it alongside lint and typecheck.
  - **Admin products**: reads are uncached, in `src/lib/admin/catalog.ts`. Writes are in `src/app/admin/products/actions.ts`, validated by the Zod schemas in `src/lib/admin/validation.ts` (prices are typed in dollars and converted to cents with string arithmetic). A product's slug is fixed after creation. Stock (availability) is never written by the details form, so it can't overwrite checkout reservations. Image URLs are limited to the `next.config.ts` `remotePatterns`.
  - **Admin categories** (`/admin/categories`): reads via `getAdminCategories()` (with product counts), writes in `src/app/admin/categories/actions.ts` (`createCategory`, `renameCategory`, `deleteCategory`), validated by the category schemas in `src/lib/admin/validation.ts`. A category's slug is fixed after creation; only its name changes. Slugs in `RESERVED_CATEGORY_SLUGS` (static `/collections/*` routes such as `new`) are refused. Delete relies on the `ON DELETE RESTRICT` FK from `products`, so a category with products can't be removed. Each write calls `updateTag(PRODUCTS_TAG)`, because the storefront's cached reads include categories.
  - **Admin inventory** (`/admin/inventory`, plan in `_plans/inventory-plan.md`): admin stock writes go only through `src/lib/inventory.ts`, each a single guarded UPDATE. `setStock` is a compare-and-set on the figure the admin saw (`updateStock` action, for counts). `adjustStock` adds or removes units relative to current stock, within 0..`MAX_STOCK` (`adjustStock` action in `src/app/admin/inventory/actions.ts`, for deliveries and write-offs), so it never conflicts with checkout. "Held" units (pending/processing order lines, `heldUnitsSubquery()`) are derived, never stored. On hand = stock + held. There is no stock history table.
  - **Sign-in/sign-up use `authClient`, not server actions**: Better Auth's rate limiter only runs on HTTP requests to `/api/auth`, so direct `auth.api.signInEmail` calls would bypass it. After an auth change, navigate with `window.location.assign`; the client router cache holds routes prefetched under the old session. Sign-out is a server action (`src/app/(auth)/actions.ts`).
  - **Verifying auth**: with `cacheComponents`, a 404 or redirect raised inside a Suspense boundary still returns HTTP 200 (the shell has already streamed). Check the body for `NEXT_HTTP_ERROR_FALLBACK;404` / `NEXT_REDIRECT`, not the status code.
- **Database conventions** (catalog: `src/db/schema/catalog.ts`)
  - Money is stored as integer cents in a single currency (USD) with no currency column. Name these columns `*Cents`. Never use floats or `numeric` for money. `formatPrice` takes cents.
  - Stock is one `products.stock` integer with CHECK ≥ 0. Sold out is derived from `stock = 0`; never store it as a status column. Keep invariants as DB CHECK constraints.
  - Keep the schema simple. Orders exist (below). Don't add payment or refund tables, wishlists, reviews, warehouses or variants until asked. `colors` is a display count, not a variant.
  - Schema changes go through `db:generate` + `db:migrate`, with the migration files committed. Don't use `db:push`.
  - Storefront reads go only through the `'use cache'` functions in `src/lib/products.ts` (tag `products`), which return the `Product` view-model rather than raw rows. After any catalog write, call `revalidateTag("products")`. `src/lib/catalog.ts` is editorial content only.
  - The seed (`src/db/seed`) must stay idempotent (upsert on `slug`). It sets `stock` only on insert, so re-seeding never resets live stock or reservations. It uses relative imports and its own client, so it doesn't load `@/lib/env`.
- **Cart ("bag")** — `src/lib/cart.ts`. One httpOnly cookie `atelier_bag` holds only `[{ s: slug, q: qty }]`, with no DB table. Prices, names and stock are never stored in it or accepted from the client. `getCart()` prices lines from `getProductsBySlugs` and computes the subtotal in cents. The mutations in `src/app/bag/actions.ts` (add, update quantity, remove) validate against `getLiveStock()`, an uncached DB read. Every write re-caps all lines to stock and drops unknown products. Reads cap for display only, because rendering can't write cookies. `getCart()` is cached per request, so the header badge and `/bag` show the same count. Cookie reads are request data, so they go inside `<Suspense>` (e.g. the header `BagCount`).
- **Checkout (Stripe-hosted Checkout Sessions)** — design in `_plans/stripe-checkout-plan.md`. The DB owns prices, stock and order state. Stripe only collects payment. Session line items are inline `price_data` built from order lines, so there are no Stripe Products or Prices.
  - `startCheckout` (`src/app/checkout/actions.ts`, requires sign-in) reprices the bag from `getCheckoutProducts()` (uncached). If anything is sold out or over stock, it re-caps the bag and refuses. It closes the customer's earlier open checkouts, then `reserveOrder()` inserts the order and its items and decrements stock in one `db.batch`. The `products_stock_nonneg` CHECK makes a lost race roll back. Only then does it create the session (idempotency key = order id, `expires_at` = 31 min, `adaptive_pricing` off) and redirect to Stripe.
  - **Payment state changes only from confirmed webhook events.** `applyCheckoutSessionEvent(type, session)` (`src/lib/orders.ts`) is the only path to `processing` or `paid`, and only the webhook route calls it. It checks metadata order id, session id, `amount_total`, currency and mode. Never update payment state from the success URL, a `sessions.retrieve`, or anything the browser sends. The only non-webhook transition is `closeCheckout()`, which returns stock after Stripe confirms a session is `expired`.
  - Webhook: `src/app/api/stripe/webhook/route.ts` verifies the raw body, skips event ids already in `stripe_events`, and handles only `checkout.session.completed`, `async_payment_succeeded`, `async_payment_failed` and `expired` (`CHECKOUT_SESSION_EVENTS`). Other types get a 200 and are not recorded. Locally, `stripe listen` must be running and its `whsec_` must be in `.env.local` before `npm run dev` starts. It records the event after the effect. Every transition is a guarded `UPDATE … WHERE status IN (…)`, so duplicates and out-of-order events are no-ops. `releaseOrder()` returns stock in a single statement that can't run twice.
  - `/checkout/complete` (success_url) is read-only for orders. It finds the signed-in user's order for the session, removes its slugs from the bag, and redirects to the order page, which auto-refreshes while `pending` until the webhook lands. `/checkout/cancel` expires the session, then releases stock. If Stripe can't confirm the expiry, the reservation stays until the webhook or `orders:sweep`.
  - Stock is released only once Stripe confirms the session can no longer be paid. If a payment still arrives for a released order, `markPaid` reclaims the stock or logs `REFUND NEEDED`.
  - After stock changes, use `updateTag(PRODUCTS_TAG)` in actions and `revalidateTag(PRODUCTS_TAG, "max")` in route handlers.
  - Customer pages: `/account/orders` and `/account/orders/[id]`, scoped by `userId`. The `[id]` param makes `usePathname` suspend, which is why the account nav and breadcrumbs sit in `<Suspense>`.
- **Orders** — `src/db/schema/orders.ts`. `orders` belongs to a `user` (required, `ON DELETE RESTRICT`), has an app-generated uuid id, and an explicit `order_status` enum (`pending` → `processing` → `paid`, or `expired`/`failed`). Status only moves forward. Stripe ids (`stripeCheckoutSessionId`, `stripePaymentIntentId`) are unique columns, and a CHECK requires both plus `paidAt` before an order can be `paid`. `stockReleasedAt` guards against returning reserved stock twice. `order_items` snapshot slug, name, image and `unitPriceCents` at purchase, with CHECKs on quantity (1–99) and `lineTotalCents = unitPriceCents × quantity`. `stripe_events` (PK = Stripe event id) dedupes webhooks.
- **`server-only` is deliberately not used** in the auth/db/env modules because the Better Auth CLI can't load config files that import it. Don't add it to those modules or anything they import.
- Path alias: `@/*` → `src/*`.
- Tailwind v4 is wired through the `@tailwindcss/turbopack` loader in `next.config.ts` (no PostCSS config); styles start from `src/app/globals.css`.
