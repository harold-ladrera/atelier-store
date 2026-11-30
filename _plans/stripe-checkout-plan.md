# Stripe Checkout for Atelier

## Context
The bag (`src/lib/cart.ts`, cookie `atelier_bag` holding only `{s, q}`) prices lines server-side from the DB. `/bag` currently shows a disabled "Checkout coming soon" button. This plan adds paid orders using **Stripe-hosted Checkout Sessions**. The rule throughout: our DB owns catalog, prices, stock and order state. Stripe owns collecting payment. Nothing the browser sends (prices, totals, "paid" flags, query params) is trusted.

Decisions confirmed with the user: **sign-in is required** to check out, and **stock is reserved when the session is created** and released if the session expires or the payment fails.

> **Amendment (webhook step): confirmed webhook events are the only source of payment state.** `syncCheckoutSession` became `applyCheckoutSessionEvent(type, session)`, and only the webhook calls it. `/checkout/complete` no longer retrieves the session or changes the order. It finds the customer's order, tidies the bag and redirects, and the order page auto-refreshes while `pending`. `closeCheckout` (cancel, earlier open checkouts, `orders:sweep`) only returns stock once Stripe confirms a session is `expired`, and never marks anything paid. Where the sections below mention a success-page sync or the sweep applying a payment, this amendment takes precedence.

## Who owns what
| Our DB (source of truth) | Stripe |
|---|---|
| Product name, image, `priceCents`, `stock` (read **uncached**, straight from the DB, at checkout) | Payment page, payment methods (dynamic, no `payment_method_types`), 3DS/SCA |
| Order, order lines (price snapshots), status, stock reservations | Card data / PCI, payment status, refunds and disputes in the Dashboard |
| Who owns each order (`userId`) | Collecting the shipping address (US only to start), receipt email |

- No Stripe Products or Prices catalog. Each session uses inline `price_data` built from our order lines, so prices can't drift between the two systems.
- Tax stays off. `automatic_tax` needs active Stripe Tax registrations, which is a separate task. Shipping is free, matching the bag copy.

## Database changes (`src/db/schema/orders.ts`, re-exported from the barrel; created with `db:generate` + `db:migrate`)
```ts
orderStatus = pgEnum("order_status", ["pending", "processing", "paid", "expired", "failed"])
//  pending    – session created, stock reserved
//  processing – customer finished Checkout but an async method (e.g. ACH) hasn't settled; stock still reserved
//  paid       – terminal success
//  expired/failed – terminal; stock has been returned

orders {
  id: uuid PK (generated in the app with crypto.randomUUID, so it can be the Stripe idempotency key)
  userId: text NOT NULL → user.id ON DELETE RESTRICT
  status: orderStatus NOT NULL default 'pending'
  subtotalCents, totalCents: integer NOT NULL  CHECK >= 0   // USD cents, no currency column (convention)
  stripeCheckoutSessionId: text UNIQUE (nullable until the session is created)
  stripePaymentIntentId: text
  email: text                          // from Stripe customer_details
  shippingName: text, shippingAddress: jsonb   // snapshot from collected_information
  expiresAt: timestamptz NOT NULL      // = session expires_at
  paidAt, stockReleasedAt: timestamptz
  createdAt, updatedAt
  CHECK (status <> 'paid' OR paid_at IS NOT NULL)
  CHECK (stock_released_at IS NULL OR status IN ('expired','failed'))
  index (userId, createdAt desc)
}

orderItems {
  id identity PK
  orderId: uuid → orders.id ON DELETE CASCADE
  productId: integer → products.id ON DELETE RESTRICT
  productSlug, productName, imageUrl: text NOT NULL     // snapshot for the order history
  unitPriceCents, quantity, lineTotalCents: integer NOT NULL
  CHECK quantity BETWEEN 1 AND 99; CHECK unit_price_cents >= 0; CHECK line_total = unit_price * quantity
  UNIQUE (orderId, productId)
}

stripeEvents {                // dedupe + audit
  id: text PK                 // evt_…
  type: text NOT NULL
  processedAt: timestamptz NOT NULL default now()
}
```
No cart, payment or refund tables. Refunds and disputes stay in the Stripe Dashboard for now.

**Atomicity on neon-http.** It has no interactive transactions, but `db.batch([...])` runs as a single transaction. Every state change below is one batch or one guarded SQL statement, so it holds up under concurrent requests and retries.

## Payment flow
1. **`/bag` button → Server Action `startCheckout`** (`src/app/checkout/actions.ts`)
   - `requireUser("/bag")`. Signed-out users go to sign-in and come back to the bag.
   - `readCart()`, then a new **uncached** `getCheckoutProducts(slugs)` in `src/lib/cart.ts` (id, slug, name, image, priceCents, stock, read directly from the DB, the same way `getLiveStock` does).
   - **Stock check #1.** If any line is sold out, unknown, or over stock: re-cap with the existing logic, `writeCart`, and return an error so `/bag` shows the change. If the bag is empty, return an error.
   - **Release this user's earlier reservations:** call `stripe.checkout.sessions.expire` on their open `pending` orders and run `releaseOrder()` on each. This stops repeated clicks from piling up reservations.
   - **Reserve (stock check #2, atomic)** in one `db.batch`:
     `INSERT orders (pending, totals computed from DB prices)`, `INSERT order_items`, then for each line `UPDATE products SET stock = stock - q WHERE id = ? AND stock >= q`. If stock changed after check #1, the `products_stock_nonneg` CHECK fails and the whole batch rolls back. We then re-read stock, re-cap the bag and return "Availability changed".
   - `updateTag("products")` so the storefront shows the reduced stock.
   - `stripe.checkout.sessions.create({ mode: "payment", line_items: price_data from order_items (usd, unit_amount = unitPriceCents), client_reference_id: orderId, metadata: { orderId }, payment_intent_data: { metadata: { orderId } }, customer_email: user.email, shipping_address_collection: { allowed_countries: ["US"] }, expires_at: now + 30 min, success_url: `${BASE}/checkout/complete?session_id={CHECKOUT_SESSION_ID}`, cancel_url: `${BASE}/checkout/cancel?order=${orderId}`, integration_identifier: "atelier-checkout-<8 letters>" }, { idempotencyKey: orderId })`.
   - If that call fails, run `releaseOrder(orderId, "failed")` and return an error. If it succeeds, save `stripeCheckoutSessionId` and `expiresAt`, then `redirect(session.url)`.
   - The bag cookie is **not** cleared yet, so a customer who abandons checkout still has their bag.
2. **Customer pays on Stripe.**
3. **`GET /checkout/complete?session_id=…`** (Route Handler, so it can set cookies)
   - Requires a session. Loads the order **by session id AND userId**, so another user's session id gives a 404.
   - Calls `stripe.checkout.sessions.retrieve(id)` server-to-server and passes the result to the same `syncCheckoutSession()` the webhook uses. This only speeds up the confirmation. The query param is never treated as proof of payment.
   - If the order is `paid` or `processing`, deletes from the bag cookie the slugs that are in the order. Then redirects to `/account/orders/[id]`.
4. **`GET /checkout/cancel?order=…`** (Route Handler): requires the user to own the order and that it is still `pending`. It expires the Stripe session, runs `releaseOrder`, and redirects to `/bag?checkout=canceled`.
5. **`/account/orders` and `/account/orders/[id]`**: Server Components inside `<Suspense>`. They call `requireUser` and filter by `userId`. Status copy: pending → "Awaiting payment", processing → "Payment processing", paid → confirmation. Add "Orders" to `account-nav.tsx`.

## How payment success is confirmed
Only by data that comes **from Stripe's API or a signature-verified webhook**. `syncCheckoutSession(session)` (in `src/lib/orders.ts`) is the single place an order changes state:
- Find the order by `session.metadata.orderId` and require `order.stripeCheckoutSessionId` to be null or equal to `session.id` (fill it in if null).
- Require `session.amount_total === order.totalCents`, `session.currency === "usd"` and `session.mode === "payment"`. On a mismatch, log an error and don't mark the order paid.
- `payment_status === "paid"` → `UPDATE orders SET status='paid', paid_at=now(), payment_intent, email, shipping… WHERE id=? AND status IN ('pending','processing')`.
- `payment_status === "unpaid"` (async method still settling) → the same update with `status='processing'`, guarded by `WHERE status='pending'`.
- Status only ever moves forward. The `WHERE` guards make repeated or out-of-order calls do nothing.

## Webhook flow (`src/app/api/stripe/webhook/route.ts`, POST)
1. `const body = await request.text()` (raw body), then `stripe.webhooks.constructEvent(body, request.headers.get("stripe-signature"), env.STRIPE_WEBHOOK_SECRET)`. A bad signature returns **400** and nothing else runs.
2. **Dedupe:** if `stripeEvents` already has `event.id`, return 200 immediately.
3. Dispatch:
   | Event | Action |
   |---|---|
   | `checkout.session.completed` | `syncCheckoutSession` → paid or processing |
   | `checkout.session.async_payment_succeeded` | `syncCheckoutSession` → paid |
   | `checkout.session.async_payment_failed` | `releaseOrder(orderId, "failed")` |
   | `checkout.session.expired` | `releaseOrder(orderId, "expired")` |
   | anything else | ignore (still recorded) |
4. Write the status change and `INSERT stripe_events … ON CONFLICT DO NOTHING` in the **same `db.batch`**, so we never record an event as processed without its effect being applied.
5. If stock changed, `revalidateTag("products", "max")`. Return 200. An unexpected error returns **500**, and Stripe retries for up to 3 days.
6. No auth or proxy on this route. The signature is what authenticates it, and the `proxy.ts` matcher doesn't cover `/api/stripe`.

**`releaseOrder(orderId, status)`** is one statement, so stock can never be returned twice:
```sql
WITH released AS (
  UPDATE orders SET status = $status, stock_released_at = now()
  WHERE id = $orderId AND status IN ('pending','processing') RETURNING id)
UPDATE products p SET stock = p.stock + oi.quantity
FROM order_items oi JOIN released r ON oi.order_id = r.id
WHERE p.id = oi.product_id
```
A `paid` order is never released. Paid orders stay paid, and refunds are handled in the Dashboard.

## Duplicate and out-of-order events
- The `stripe_events` PK catches exact redeliveries.
- Concurrent duplicates that both get past the check are still safe, because every transition is a guarded `UPDATE … WHERE status IN (…)` and the release is the single CTE above. The second one matches 0 rows.
- The success-page sync and the webhook can race. They run the same idempotent function, so whichever runs first wins and the other does nothing.

## Failed or abandoned payments
- **Card declined on Stripe's page:** the session stays open and the customer can retry within the 30 minutes. Nothing happens on our side.
- **Customer clicks back or cancel:** `/checkout/cancel` expires the session and returns the stock right away.
- **Customer closes the tab:** the session expires after 30 minutes, `checkout.session.expired` arrives, and the stock is returned.
- **Async payment fails later:** `async_payment_failed` marks the order failed and returns the stock.
- **Lost webhooks:** `npm run orders:sweep` (`src/db/scripts/sweep-orders.ts`) finds `pending` orders whose `expiresAt` is more than 1 hour past, retrieves each session from Stripe, and runs `syncCheckoutSession` or `releaseOrder`. It's safe to run any time.

## Config and files
- `npm i stripe@23.2.0`. `src/lib/stripe.ts` exports `new Stripe(env.STRIPE_SECRET_KEY, { apiVersion: "2026-11-18.endive" })`, using the instance pattern rather than a global key.
- Add to `src/lib/env.ts` and `.env.example`: `STRIPE_SECRET_KEY` (a **restricted key** `rk_…` limited to Checkout Sessions read/write) and `STRIPE_WEBHOOK_SECRET` (`whsec_…`). Use a Stripe **sandbox** for development. URLs are built from `BETTER_AUTH_URL`.
- New: `src/db/schema/orders.ts`, `src/lib/orders.ts` (`syncCheckoutSession`, `releaseOrder`, `getOrdersForUser`, `getOrderForUser`), `src/lib/stripe.ts`, `src/app/checkout/actions.ts`, `src/app/checkout/complete/route.ts`, `src/app/checkout/cancel/route.ts`, `src/app/api/stripe/webhook/route.ts`, `src/app/account/orders/{page,[id]/page}.tsx`, `src/db/scripts/sweep-orders.ts`.
- Edit: `src/db/schema/index.ts`, `src/lib/cart.ts` (`getCheckoutProducts`), `src/app/bag/page.tsx` (replace the disabled button with a checkout form and button that uses `useActionState`, and show `?checkout=canceled`), `src/app/account/account-nav.tsx`, `CLAUDE.md` (add an Orders/Stripe architecture note and update the "No checkout" line).
- Reuse: `readCart`/`writeCart`/`MAX_LINE_QUANTITY` (`src/lib/cart.ts`), `requireUser`/`safeNext` (`src/lib/auth/session.ts`), `formatPrice` (`src/lib/catalog.ts`), `PRODUCTS_TAG` (`src/lib/products.ts`), existing UI primitives (`btn`, `stack`, `StockIndicator`, account `DetailList`). Follow the `build-ui` skill for the new pages.

## Verification
1. `npm run db:generate`, check the SQL, `npm run db:migrate`, then `npm run typecheck` and `npm run lint`.
2. Run `stripe listen --forward-to localhost:3000/api/stripe/webhook` and put its `whsec_` in `.env.local`. Then `npm run dev`.
3. **Happy path:** sign in, add 2 units, check out, pay with `4242 4242 4242 4242`. Expected: order `paid`, stock lowered once, bag cleared, order visible in `/account/orders`, a `stripe_events` row created.
4. **Price tampering:** edit the cookie or the form. Only slug and quantity are read, and the Stripe page shows the DB price. Change a product's price in `db:studio` before checking out: the session uses the new price.
5. **Stock race:** with stock = 1, start checkout in two browsers. The second one gets "Availability changed" and no session.
6. **Abandon:** start checkout and click back. Stock comes back right away. Start checkout again and run `stripe trigger checkout.session.expired`, or expire the session through the Stripe MCP, and confirm stock is restored **once**.
7. **Duplicate events:** `stripe events resend evt_…` for completed and expired events. No double stock change, the 200 is logged as a duplicate.
8. **Decline / async:** card `4000 0000 0000 0002` leaves the session open. An ACH test account moves the order to `processing`, then paid or failed, with stock restored on failure.
9. **Forged webhook:** `curl -X POST` with no or a bad `stripe-signature` returns 400 and the DB is unchanged. A forged `/checkout/complete?session_id=` from another user returns a 404 body (`NEXT_HTTP_ERROR_FALLBACK;404`) and doesn't change status.
10. Cross-check the Stripe side with the Stripe MCP (`stripe_api_read` on the session and payment intent): `amount_total` should equal `orders.total_cents`, and `metadata.orderId` should match.
