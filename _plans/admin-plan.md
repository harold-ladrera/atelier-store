# Admin experience (v1)

## Context
`/admin` exists only as a placeholder. `src/app/admin/layout.tsx` gates it with `requireAdmin()` and `src/app/admin/page.tsx` shows "Signed in as …". Admins need to manage the catalog (products, categories, stock) and see orders. The rules stay the same as the rest of the app. The DB owns prices and stock. Payment state changes only through the Stripe webhook. Catalog writes invalidate `PRODUCTS_TAG`. Every server entry point verifies its own caller.

Scope for v1: list, create and edit products; create, rename and delete categories; view and set stock; read-only orders. Out of scope: dashboards, metrics, product deletion, image uploads, order status changes or refunds, extra roles and audit tables.

**No schema changes.** `categories`, `products` and `orders` already have every column and CHECK this needs.

## Defaults I chose (say if you want any changed)
- **Slugs can't be changed after creation**, for products and categories. A changed slug would break `/products/[slug]` and `/collections/[slug]` links, bag cookies (`{s, q}`) and `order_items.productSlug` links. The edit form shows the slug as read-only.
- **Image = URL field**, validated against the `next.config.ts` `remotePatterns` (`https://images.unsplash.com/photo-*`). Any other host would crash `next/image` on the storefront. Uploads come later.
- **Stock is changed only by the stock action**, never by the product edit form, so editing a description can't overwrite stock reserved by a concurrent checkout. The create form sets initial stock.
- **Delete a category only when it has no products.** `products.categoryId` is `ON DELETE RESTRICT`, so the action catches the FK error and explains it.
- **Orders are read-only.** Admin pages never change payment state (CLAUDE.md rule). Refunds stay in the Stripe Dashboard.

## Routes
All live under the existing `src/app/admin/layout.tsx`, which keeps its `AdminGate`. Each page's data component sits in its own `<Suspense>`, following the `/account` pattern.

| Route | Purpose |
|---|---|
| `/admin` | `redirect("/admin/products")` (no overview/dashboard) |
| `/admin/products` | Table: thumbnail, name, slug, category, price (+ compare-at), badge, **stock with inline update form**, edit link. `?stock=low\|out` filter using `stockStatus()` thresholds from `src/lib/catalog.ts`; `?category=<slug>` filter |
| `/admin/products/new` | Create form |
| `/admin/products/[id]` | Edit form (by numeric id: stable, not the slug). Invalid or unknown id → `notFound()` |
| `/admin/categories` | List with product counts. Create form, inline rename, delete (enabled only when the count is 0) |
| `/admin/orders` | All customers' orders, newest first. `?status=` filter (all five enum values, default = all), `?page=` offset pagination of 50. Columns: order no., date, customer email, items, total, status |
| `/admin/orders/[id]` | Order detail: lines (snapshots), totals, customer (user name/email + Stripe email), shipping, Stripe session/PI ids, timestamps incl. `stockReleasedAt` |

`[id]` params make `usePathname` suspend. The admin nav and breadcrumbs therefore sit in `<Suspense>` with a neutral fallback, the same way `account-nav.tsx` does it.

## Files

### Data layer: `src/lib/admin/` (new)
Uncached, direct DB reads, like `getLiveStock`/`getCheckoutProducts` in `src/lib/cart.ts`. Admins must see live stock, not the hours-cached `'use cache'` storefront reads. **Every exported read starts with `await requireAdmin()`**, so a page that forgets its own check still can't leak data.
- `catalog.ts`: `getAdminProducts({ stock?, category? })`, `getAdminProduct(id)`, `getAdminCategories()` (with `count(products)`).
- `orders.ts`: `getAdminOrders({ status?, page })` (joins `user` for email), `getAdminOrder(id)` (uses `isOrderId` from `src/lib/orders.ts`, with items + user).
- `validation.ts`: shared Zod schemas.
  - `productSchema`: name, categoryId, price, optional compare-at, colors ≥ 1, badge enum, imageUrl (Unsplash pattern), description, details (one per line → `text[]`), stock ≥ 0 on create.
  - `categorySchema`: slug `^[a-z0-9]+(-[a-z0-9]+)*$`, name.
  - `stockSchema`: id, `expected`, `stock` int 0–100000.
  - `parsePriceToCents(input)`: string-based, `^\d{1,7}(\.\d{1,2})?$` → integer cents, no float maths. Also checks `compareAt > price` up front so the user sees a field error instead of a CHECK violation.

### Shared helpers (small moves, no behaviour change)
- Move `isConstraintError` from `src/lib/orders.ts` to `src/db/errors.ts` and export it. Both orders and the admin actions use it (`products_slug_unique`, `categories_slug_unique`, `products_category_id_categories_id_fk`, CHECKs).
- Move `OrderStatus`, `orderDate`, `orderNumber` from `src/app/account/orders/order-status.tsx` to `src/components/order-status.tsx` and update the two account imports. Admin pages reuse them.

### Server Actions: `"use server"`, one file per area
`src/app/admin/products/actions.ts`: `createProduct`, `updateProduct`, `updateStock`. `src/app/admin/categories/actions.ts`: `createCategory`, `renameCategory`, `deleteCategory`.

Every action has the same shape:
```ts
export async function updateStock(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  await requireAdmin();                         // 1. first statement, always
  const parsed = stockSchema.safeParse(...);    // 2. FormData is untrusted
  if (!parsed.success) return fieldErrors(parsed);
  // 3. guarded write
  const rows = await db.update(products)
    .set({ stock: parsed.data.stock })
    .where(and(eq(products.id, id), eq(products.stock, expected)))
    .returning({ stock: products.stock });
  if (rows.length === 0) return { status: "error", message: "Stock changed since you loaded this page (an order may have reserved some). Reload and try again." };
  updateTag(PRODUCTS_TAG);                      // 4. read-your-writes on storefront + admin
  return { status: "ok", message: "Stock updated." };
}
```
- `AdminFormState = { status: "idle" | "ok" | "error"; message: string; fieldErrors?: Record<string, string> }`, like `BagActionState`. Returns only what the UI renders, never rows.
- **Stock uses compare-and-set** (`WHERE stock = expected`). Checkout's `reserveOrder` and `releaseOrder` change stock with relative `stock ± n`. A blind absolute write from a stale admin page could otherwise erase a reservation or a release.
- `createProduct`: insert, catch slug unique → field error, `updateTag`, `redirect("/admin/products/<id>")`. `updateProduct`: update by id, excluding slug and stock. `categoryId` is validated against an existing category; the FK enforces it too.
- `deleteCategory`: delete by id. FK violation → "Move or remove its N products first."
- Inputs are ids plus the admin's change. Nothing else is read from the client.

### UI components: `src/app/admin/`
- `admin-nav.tsx` (client): Products / Categories / Orders, plus "View store" and Sign out (reuses `signOut` from `src/app/(auth)/actions.ts`). Same structure and classes as `account-nav.tsx`, including the suspended `usePathname`.
- `layout.tsx`: keeps `AdminGate`, adds the header (eyebrow "Atelier admin") and the nav grid, same layout as `account/layout.tsx`.
- `admin-skeleton.tsx`: fallback, modelled on `account-skeleton.tsx`.
- `products/product-form.tsx` (client, `useActionState`): one form for create and edit, with `mode` and `defaultValues` props. Category `<select>` from `getAdminCategories()`, badge select, price inputs in dollars, per-field errors with `aria-describedby`, read-only slug on edit, a stock field only in create mode.
- `products/stock-form.tsx` (client): a small number input + Save per row, with a hidden `id` and `expected`. Shows `StockIndicator` (`src/components/stock-indicator.tsx`) beside it and an `aria-live` message.
- `categories/category-row.tsx` (client): inline rename form and delete button. Delete is a plain submit, with no `confirm()` dialog, disabled when `count > 0`.
- Reused: `formatPrice`, `stockStatus` (`src/lib/catalog.ts`), `Breadcrumbs`, `DetailList` (`src/app/account/detail-list.tsx`, moved to `src/components/` if it's needed in both places), `OrderStatus`, `next/image` thumbnails, existing CSS utilities (`container-page`, `stack`, `divider`, `btn`, `label`, `eyebrow`).

## Verification strategy (authorization)
Defence in depth. Each layer is enough on its own for the pages that rely on it:
1. **`src/proxy.ts`** (exists): cookie-presence redirect only. It's a UX shortcut, not security.
2. **`admin/layout.tsx` `AdminGate`** (exists): `requireAdmin()` reads the DB session with the cookie cache bypassed. Anonymous users go to `/sign-in?next=/admin`; non-admins get `notFound()`.
3. **Every admin page** calls `requireAdmin()` inside its Suspense'd data component. Layouts don't re-render on client navigation, so the layout gate alone isn't enough.
4. **Every admin read in `src/lib/admin/*`** calls `requireAdmin()` itself (DAL). `requireAdmin` is React-`cache`d, so repeated calls within a request cost nothing.
5. **Every Server Action** calls `requireAdmin()` as its first statement, before parsing input. Actions are public POST endpoints whatever UI renders them.
6. There are **no admin Route Handlers** in v1. If one is added, it must follow the same rule.

Role changes take effect on the next request, because `requireAdmin` passes `disableCookieCache: true`.

## Testing end to end
No test runner exists, so testing is manual plus the project checks.
1. `npm run typecheck && npm run lint && npm run build`.
2. **Guard audit**: grep that every exported function in `src/app/admin/**/actions.ts` and `src/lib/admin/{catalog,orders}.ts` begins with `await requireAdmin()`.
3. **Access matrix** with `npm run dev` on `/admin/products`, `/admin/products/1`, `/admin/categories`, `/admin/orders`, `/admin/orders/<id>`:
   - Anonymous: redirected to sign-in.
   - Customer: body contains `NEXT_HTTP_ERROR_FALLBACK;404`. Under cacheComponents the status is still 200, so check the body, per CLAUDE.md.
   - Admin (`npm run auth:make-admin -- <email>`): pages render.
4. **Action revocation**: open the edit form as admin, run `npm run auth:make-admin -- <email> --revoke`, then submit. The action must fail and the DB must be unchanged.
5. **Catalog flows**:
   - Create a product. Check that it appears on `/collections/<cat>`, `/products/<slug>` and in search immediately (`updateTag`).
   - Edit its price. Check the storefront and the bag show the new price.
   - A duplicate slug, a bad price (`1.234`), compare-at ≤ price and a non-Unsplash URL each give field errors.
6. **Stock CAS**: open `/admin/products` in two tabs, save stock in tab A, then save in tab B. Tab B must get the "changed since you loaded" message. Then start a checkout (reserving stock) and check that the admin page shows the decremented value.
7. **Categories**: create, rename (the storefront nav/collection title updates), delete an empty category (succeeds) and a non-empty one (friendly error).
8. **Orders**: the list shows orders from several customers, the status filter and pagination work, the detail page matches `/account/orders/[id]` for the same order, and no admin UI can change status.
9. Check responsiveness at phone width: tables scroll horizontally within their container or collapse to stacked rows.
