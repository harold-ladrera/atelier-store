# Admin inventory management

## Context
Admins can already set a product's stock from `/admin/products`. `updateStock` saves only if stock still matches the figure the admin saw (a compare-and-set, "CAS"). What's missing:
- one place to see stock across the catalog, most urgent first;
- any view of units held by open checkouts;
- a way to add or remove units without retyping the total, which also conflicts with concurrent checkouts.

This plan adds those and nothing more.

**No schema changes.**
- `products.stock` stays the single figure. It means units *available to buy*: on-hand minus what open checkouts have reserved.
- The `products_stock_nonneg` CHECK stays the final guard.
- "Held" is derived from `order_items` of `pending`/`processing` orders.
- On-hand = available + held. It is shown, never stored.

## Defaults I chose (say if you want any changed)
- **No history/audit table.** `_plans/admin-plan.md` put it out of scope, and nothing here needs it. Adding one later is additive: a `stock_movements` row written in the same SQL statement as each stock change.
- **No adjustment reasons.** With nowhere to store them, a reason field would be thrown away.
- **Low stock keeps the global `LOW_STOCK_THRESHOLD = 3`** (`src/lib/catalog.ts`). There is no per-product threshold column.
- **Two write operations:**
  - **Set** is the existing CAS. It's for a stock count, where the admin needs to know nothing moved underneath them.
  - **Adjust** is new: a relative `±n`. It's for "received 12" or "2 damaged", and it can't conflict with checkouts.
- **The seed stops overwriting stock on existing products.** It currently resets `stock` on every run. On a live DB that wipes admin edits, and it erases reservations, which later releases then inflate. New products still get their seed stock.

## Files

### New
- **`src/lib/inventory.ts`**: the only code that applies admin stock writes. It has no auth and no `next/cache`, like `src/lib/orders.ts`, so a tsx script can exercise it. It has no route or action of its own; only admin actions call it. Both functions are a single SQL statement:
  - `setStock(id, expected, stock)`: `UPDATE products SET stock = $stock, updated_at = now() WHERE id = $id AND stock = $expected RETURNING stock`. Returns `{ ok: true, stock }`, or `{ ok: false, reason: "changed" | "missing" }`.
  - `adjustStock(id, delta)`: `UPDATE products SET stock = stock + $delta, updated_at = now() WHERE id = $id AND stock + $delta BETWEEN 0 AND MAX_STOCK RETURNING stock`.
    - If no row matches, it reads the current stock once, only to explain why (`"missing"`, or `"out-of-range"` with the current figure). It never writes based on that read.
  - `MAX_STOCK` moves here from `src/lib/admin/validation.ts`, which re-exports it.
- **`src/lib/admin/inventory.ts`**: `getInventory(filters)` starts with `await requireAdmin()`. It selects id, name, slug, image, category, stock and `held`. `held` comes from a `LEFT JOIN` on `SUM(order_items.quantity)` grouped by product, for orders with `status IN ('pending','processing')`, using the existing `orders_status_expires_at_idx` and `order_items_product_id_idx` indexes. Sort: stock ascending, then name, so sold-out and low stock come first.
- **`src/app/admin/inventory/page.tsx`**: `AdminPageHeader`, then `<Suspense fallback={<AdminSkeleton/>}>` around an async `InventoryList` that calls `requireAdmin()`.
  - Filters: the same GET form and `productFiltersSchema` as `/admin/products` (category, low, sold out).
  - Table columns:
    - Product (links to `/admin/products/[id]`)
    - Category
    - Available: `StockIndicator` plus the figure
    - Held
    - On hand
    - Set: the existing `StockForm`
    - Adjust: the new form
  - A one-line note above the table: "Available excludes units held by open checkouts. Held units return automatically if a checkout expires."
- **`src/app/admin/inventory/adjust-form.tsx`**: a client component with `useActionState(adjustStock)`. It sends a hidden `id` and a signed `delta` input labelled "Add or remove", with placeholder "+12 or −2". It uses the same message styling as `StockForm`.
- **`src/app/admin/inventory/actions.ts`**: `"use server"`, with `adjustStock(prev, formData)`. See the update flow below.
- **`scripts/check-stock.ts`** plus an `npm run check:stock` script in `package.json`. See Verification.

### Changed
- **`src/app/admin/admin-nav.tsx`**: add `{ href: "/admin/inventory", label: "Inventory", item: "Product" }` after Products. This drives both the nav and the breadcrumbs.
- **`src/app/admin/products/actions.ts`**: `updateStock` keeps its signature and messages, but calls `setStock()` from `src/lib/inventory.ts` instead of inlining the SQL. Its messages gain a `"missing"` case.
- **`src/app/admin/products/stock-form.tsx`**: no logic change. It is imported by the inventory page too.
- **`src/lib/admin/validation.ts`**: add `adjustStockSchema`. Re-export `MAX_STOCK` from `src/lib/inventory.ts`.
- **`src/db/seed/index.ts`**: remove `stock: sql\`excluded.stock\`` from the `onConflictDoUpdate` set. Update the seed comment, and the seed line in `CLAUDE.md`: "upserts on slug; stock is only set on insert".
- **`CLAUDE.md`**: under Admin products, add one line saying that stock changes go only through `src/lib/inventory.ts` (`setStock` CAS / `adjustStock` relative), and that "held" is derived.
- **`.env.example`**: add a commented `TEST_DATABASE_URL=`. It is used only by `check:stock` and never read by `src/lib/env.ts`.

## Validation rules
All validation is server-side Zod in `src/lib/admin/validation.ts`, backed by the `products_stock_nonneg` CHECK.

| Field | Rule |
|---|---|
| `id` | existing `productId` (`z.coerce.number().int().positive()`) |
| Set: `stock` | existing `wholeNumber("the stock", 0, MAX_STOCK)`: digits only, so no sign, decimal or blank |
| Set: `expected` | existing: an int ≥ 0. It only matters as a CAS operand. A forged value can only cause a "changed" refusal. |
| Adjust: `delta` | trimmed; `^[+-]?\d{1,6}$` (with "−" U+2212 normalised to "-"); integer; **not 0** ("Enter a change other than 0."); `abs(delta) ≤ MAX_STOCK` |
| Adjust: result | `0 ≤ stock + delta ≤ MAX_STOCK`, enforced in the `WHERE` clause atomically rather than pre-checked from a read. On failure: "Only 3 available, so you can remove at most 3." or "That would take stock over 100,000." |

The client gets no trusted input beyond `id`. Price, name and held counts are never read from the form.

## Server-side update flow

**Adjust** (`src/app/admin/inventory/actions.ts`):
1. `await requireAdmin()` as the first statement. `check:admin` enforces this.
2. `adjustStockSchema.safeParse(readFields(formData, ["id", "delta"]))`. On failure, return `{ status: "error", message }`.
3. `adjustStock(id, delta)`. This is one guarded `UPDATE … RETURNING`, so it's atomic with any concurrent `reserveOrder` decrement or `releaseOrder` increment. Relative updates commute, so neither side loses the other's change, and neither can drive stock below 0.
4. On `"missing"`: "This product no longer exists." On `"out-of-range"`: the message from the table above. In both cases call `refresh()` so the row shows live figures.
5. On success: `updateTag(PRODUCTS_TAG)`, then return "Added 12. 15 available." or "Removed 2. Now sold out."

**Set** (`updateStock`, existing): same steps 1–2 and 5. Step 3 is `setStock(id, expected, stock)`. On `"changed"` it calls `refresh()` and shows the existing "Stock changed since this page loaded" message.

**Double submit:** Adjust is not idempotent. Mitigations:
- The button is disabled while the action is pending (`useActionState`).
- The success message states the resulting figure.
- The row re-renders with live numbers.

Server Actions don't auto-retry. A token-based dedupe would need a table, so it's left out.

## Customer-facing availability stays consistent
- **One figure everywhere.** Storefront badges (`StockIndicator` via `'use cache'` `getProducts*`), bag capping (`getLiveStock`) and checkout repricing (`getCheckoutProducts`) all read `products.stock`. Admin writes change that same column, so there's nothing to sync.
- **Cache.** Both actions call `updateTag(PRODUCTS_TAG)` after a successful write, so collection, product and search pages re-render with the new availability on the next request. Failed writes don't touch the cache.
- **Safety doesn't depend on the cache.** If a storefront page were stale, the bag mutations validate against live stock, and `startCheckout` reprices, re-caps and refuses over-stock bags. `reserveOrder`'s CHECK also stops a lost race. A lowered figure can make a bag line show "reduced", but it can never oversell.
- **Reservations survive admin edits.**
  - Adjust is relative, so it composes with reserve and release.
  - Set is a CAS, so it can't erase a reservation made after the page loaded.
  - When a checkout expires, `releaseOrder` adds its units back on top of whatever the admin set. That's correct, because "available" excludes held units, and the Held column and note make this visible.
- **Late payments.** If an admin removes stock that a released order then pays for, `markPaid` tries to reclaim it and logs `REFUND NEEDED` if it can't. This is existing behaviour. Showing Held makes it less likely; it doesn't change it.
- **Seed.** After the seed change, re-seeding no longer resets live stock.

## Verification

### 1. Static checks (every change)
`npm run typecheck && npm run lint && npm run check:admin && npm run build`.

`check:admin` must list no offenders: the new page, `getInventory` and `adjustStock` each call `requireAdmin()`.

### 2. `npm run check:stock`: DB-level checks with `node:assert`
- **Setup:** it requires `TEST_DATABASE_URL` (a throwaway Neon branch of the dev DB) and **exits if it equals `DATABASE_URL`** from `.env.local`. It sets `DATABASE_URL` to the test URL before dynamically importing `@/lib/inventory` and `@/lib/orders`, the same pattern as `orders:sweep`.
- **Data:** it creates its own category, product and user with unique slugs/emails, and deletes them in `finally`.
- **Assertions:**
  1. `setStock` with a stale `expected` changes nothing and returns `"changed"`.
  2. `adjustStock(-n)` beyond the current stock returns `"out-of-range"`, and stock is unchanged.
  3. `adjustStock` past `MAX_STOCK` is refused.
  4. Running `reserveOrder` (qty 2) and `adjustStock(+5)` together via `Promise.all` leaves `stock = start - 2 + 5`.
  5. Calling `releaseOrder` twice on the same order restocks exactly once.
  6. A `setStock` using the figure read before a release gets `"changed"`; using the figure read after it succeeds.
  7. Held: `getInventory`'s held subquery, run here as raw SQL with no auth, counts pending/processing order lines and excludes expired ones.

### 3. Manual checks (`npm run dev`, `stripe listen` running)
1. **Access:** `/admin/inventory`.
   - Anonymous: redirected to sign-in.
   - Customer: the body contains `NEXT_HTTP_ERROR_FALLBACK;404`.
   - Admin: the page renders.
   - Inventory appears in the nav, with breadcrumbs "Admin › Inventory".
2. **Adjust:**
   - +12 on a sold-out product: the storefront product page shows "In stock" on reload.
   - −(stock) shows "Sold out".
   - −(stock+1) gives the friendly error and leaves the DB unchanged (`db:studio`).
   - `0`, `1.5`, `abc` and an empty value give field messages.
3. **Set CAS:** two tabs. Save in A, then save in B: B shows "changed" and its row refreshes.
4. **Held:**
   - As a customer, start a checkout for 2 units and stay on Stripe. The admin row shows Available −2, Held 2, On hand unchanged.
   - Adjust +5 during the checkout: it succeeds without a conflict.
   - Cancel the checkout: Held 0, Available returns to the expected total.
5. **Bag consistency:** with 3 in a customer's bag, set the stock to 1. `/bag` shows the line as reduced to 1, and checkout charges for 1.
6. **Revocation:** open the inventory page, run `npm run auth:make-admin -- <email> --revoke`, then submit Adjust. It fails and the DB is unchanged.
7. **Seed:** run `db:seed` after an admin edit. Stock is unchanged, and other fields are re-upserted.
8. **Phone width:** the table scrolls sideways inside its container, and the forms stay usable.

## Out of scope
- Stock history or audit
- Adjustment reasons
- Per-product thresholds
- Bulk or CSV edits
- Warehouses or variants
- Notifications
- Pagination: add it alongside the products list if the catalog grows
