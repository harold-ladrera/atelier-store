# Shopping cart ("bag") plan

## Context
The storefront has a catalog (`products.priceCents`, a single `products.stock` int with CHECK ≥ 0) and email/password auth, but no cart. The header bag shows a hardcoded `0` linking to a non-existent `/bag`. The product page "Add to bag" button does nothing. We need a cart that can add items, change quantity and remove items, always shows current prices and a subtotal, and never allows a quantity above available stock. No checkout and no Stripe yet.

**Persistence (chosen): a cookie cart.** One httpOnly cookie holds only `[{ s: slug, q: qty }]`. There's no schema change or migration, guests can use it, and nothing needs merging on sign-in. Prices, names and stock are **never** stored in the cookie. They are re-read on the server every time. Because the server re-validates every line, the cookie doesn't need an HMAC signature. Tampering can only change the visitor's own list of slugs, and the stock checks clamp it anyway. If we later want carts across devices, this becomes a `cart_items` table behind the same `src/lib/cart.ts` API.

## Data flow
```
Product page (static shell)                  Header (static) ──<Suspense>── <BagCount/> reads cookie → count
  <AddToBag slug> (client, useActionState)
        │ form action
        ▼
src/app/bag/actions.ts  ("use server")
  1. zod-parse input (slug, qty)
  2. readCart()  ← cookie
  3. getLiveStock([slugs])  ← uncached DB query (fresh stock)
  4. apply change, clamp/reject against stock
  5. writeCart() → cookies().set(...)   → Next re-renders current page + layouts (header count updates)
  6. return { ok, message }  (e.g. "Only 2 left")
        ▲
/bag page  ──<Suspense>── getCart():
  readCart() → getProductsBySlugs(slugs) (existing cached view-model, src/lib/products.ts)
  → join qty + current price → lines, clamp display qty to stock, flag sold-out
  → subtotalCents = Σ priceCents × qty over purchasable lines
  <BagLine> per line: quantity stepper + remove (client forms → actions)
```

## Files
**New**
- `src/lib/cart.ts`: the cart data layer. It has no `server-only`, matching the repo convention.
  - `CART_COOKIE = "atelier_bag"`, plus cookie options: `httpOnly`, `sameSite: "lax"`, `secure` in prod, `path: "/"`, 30-day `maxAge`.
  - A Zod schema for the cookie: an array (max 50 lines) of `{ s: string ≤ 200, q: int 1..999 }`. It dedupes on slug, and invalid or corrupt JSON becomes an empty cart.
  - `readCart()` and `writeCart(lines)`. `writeCart` deletes the cookie when the cart is empty.
  - `getLiveStock(slugs)`: a direct, **uncached** `db.select({slug, stock})` used only by mutations. The cached catalog can be stale if stock is ever edited without `revalidateTag`.
  - `getCart()` returns the `Cart` view-model: `{ lines: CartLine[], itemCount, subtotalCents }`, where `CartLine = { product: Product, quantity, lineTotalCents, maxQuantity, issue: null | "sold-out" | "reduced" }`. It reuses `getProductsBySlugs` and drops unknown slugs.
- `src/app/bag/actions.ts` contains `addToBag(prev, formData)`, `updateQuantity(prev, formData)` and `removeFromBag(prev, formData)`. They return `{ status: "ok" | "error", message? }` for `useActionState`.
- `src/app/bag/page.tsx`: a static heading and empty-state shell, with the lines and summary inside `<Suspense>` because cookies are request data. It shows the subtotal through `formatPrice` and a disabled "Checkout — coming soon" placeholder.
- `src/app/bag/bag-line.tsx` (client): the image, name, `ProductPrice`, a −/+ stepper and qty, Remove, and inline messages. The stepper buttons are submit buttons carrying `qty`, so they work without JS too.
- `src/components/add-to-bag.tsx` (client) replaces the inert button in `ProductHero`. It keeps the "Sold out" disabled state and shows the action message ("Added to bag", "Only 2 left — you already have 2").
- `src/components/bag-count.tsx`: an async server component that reads the cookie and renders the count and `aria-label="Bag, N items"`.

**Edited**
- `src/app/products/[slug]/page.tsx`: swap the button (around line 103) for `<AddToBag slug soldOut />`.
- `src/components/site-header.tsx`: wrap the bag badge in `<Suspense fallback={0-badge}><BagCount/></Suspense>` so the header shell stays static.
- `CLAUDE.md`: add a short "Cart" bullet covering the cookie shape, that prices and stock are never stored, that mutations validate against `getLiveStock`, and where to swap in a DB table later.

Reused: `getProductsBySlugs` and `Product` (`src/lib/products.ts`), `formatPrice` and `stockStatus` (`src/lib/catalog.ts`), `ProductPrice`, `StockIndicator`, and `BagIcon`. There's no auth gating, because the cart is per-browser and touches no user data. `proxy.ts` matcher is unchanged.

## Stock validation rules (server-side, in actions)
- **add**: the new qty is the current qty + 1 (or the form's qty).
  - If stock is 0 or the slug is unknown, the action errors with "Sold out" or "Not found" and leaves the cart unchanged.
  - If the new qty is over stock, it sets qty to stock and returns "Only N available".
  - It also rejects adding a new line when the cart already has 50 lines.
- **update**: a qty below 1 removes the line. A qty above stock is clamped to stock with a message. If stock is 0, the line is removed with a "now sold out" message.
- **remove**: always allowed.
- **On read (`getCart`)**: rendering can't write cookies, so lines are clamped for display only. A qty above current stock is shown as `stock` with `issue: "reduced"`. Stock 0 gives `issue: "sold-out"`, and the line is excluded from the subtotal. The next mutation saves the clamped values.
- The DB CHECK `stock >= 0` stays the final invariant. No stock is reserved or decremented, because that belongs to checkout.

## Server-side responsibilities
- Validate all input with Zod, both the action form data and the cookie contents.
- Treat the cookie as untrusted: no price, name or stock ever comes from it.
- Price every line from the DB at read time, so prices are always current, and compute the subtotal in integer cents on the server.
- Enforce stock in every mutation using a fresh DB read.
- Own the cookie, which is httpOnly and therefore never touched by client JS.

## Verification
1. Run `npm run typecheck`, `npm run lint` and `npm run build`. The build must still prerender product shells, with no "uncached data outside Suspense" errors.
2. Run `npm run dev` and drive the flow in the browser via claude-in-chrome:
   - Add a product and check that the header count goes from 0 to 1.
   - Open `/bag` and check the line, price and subtotal.
   - Press +/− and Remove, and check that the subtotal recomputes.
   - Check the empty state.
3. Stock edge cases, using `npm run db:studio` to set a product's stock to 2:
   - Pressing + past 2 is blocked with "Only 2 available".
   - Setting the stock to 0 makes `/bag` flag the line as sold out and leave it out of the subtotal.
   - Changing the price in the DB and revalidating shows the new price in the bag.
4. Tampering: edit the `atelier_bag` cookie in DevTools.
   - Garbage JSON should give an empty bag.
   - `q: 9999` should be clamped to stock.
   - An unknown slug should be dropped.
   - Extra price fields should be ignored.
5. Sign in and out and confirm the bag is unaffected. That's expected for a per-browser cart.
