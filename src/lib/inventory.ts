// Admin stock writes. `products.stock` is the units available to buy: on-hand
// minus what open checkouts have reserved (src/lib/orders.ts). Checkout changes
// it with relative updates (reserve −n, release +n), so admin writes here are
// shaped to never undo one of those:
//   - setStock is a compare-and-set on the figure the admin saw, for counts;
//   - adjustStock is relative, so it composes with checkout instead of racing it.
// Each is a single guarded UPDATE: atomic on neon-http without a transaction,
// and the `products_stock_nonneg` CHECK stays the last line of defence.
//
// No auth and no next/cache here (like src/lib/orders.ts), so scripts can
// exercise it. Only admin Server Actions call these, after requireAdmin().
// The caller revalidates PRODUCTS_TAG on success.
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { orderItems, orders, products } from "@/db/schema";
import { MAX_STOCK } from "@/lib/admin/validation";

/**
 * Units reserved by open checkouts (pending or processing orders), per product,
 * as a subquery to join on `held.productId`. Derived, never stored: they return
 * to `products.stock` when releaseOrder ends the checkout, and leave the count
 * when it's paid. Building a query is not reading data; callers gate access.
 */
export function heldUnitsSubquery() {
  return db
    .select({
      productId: orderItems.productId,
      units: sql<number>`sum(${orderItems.quantity})::int`.as("units"),
    })
    .from(orderItems)
    .innerJoin(orders, eq(orderItems.orderId, orders.id))
    .where(inArray(orders.status, ["pending", "processing"]))
    .groupBy(orderItems.productId)
    .as("held");
}

export type StockWrite =
  | { ok: true; stock: number }
  | { ok: false; reason: "missing" }
  | { ok: false; reason: "changed" | "out-of-range"; stock: number };

/** Current stock, uncached; only used to explain a refused write, never to decide one. */
async function currentStock(id: number): Promise<number | null> {
  const [row] = await db.select({ stock: products.stock }).from(products).where(eq(products.id, id)).limit(1);
  return row?.stock ?? null;
}

/** Sets stock to `stock` only if it is still `expected`. */
export async function setStock(id: number, expected: number, stock: number): Promise<StockWrite> {
  const [row] = await db
    .update(products)
    .set({ stock })
    .where(and(eq(products.id, id), eq(products.stock, expected)))
    .returning({ stock: products.stock });
  if (row) return { ok: true, stock: row.stock };

  const now = await currentStock(id);
  return now === null ? { ok: false, reason: "missing" } : { ok: false, reason: "changed", stock: now };
}

/** Adds `delta` (negative removes) if the result stays within 0..MAX_STOCK. */
export async function adjustStock(id: number, delta: number): Promise<StockWrite> {
  const [row] = await db
    .update(products)
    .set({ stock: sql`${products.stock} + ${delta}` })
    .where(and(eq(products.id, id), sql`${products.stock} + ${delta} BETWEEN 0 AND ${MAX_STOCK}`))
    .returning({ stock: products.stock });
  if (row) return { ok: true, stock: row.stock };

  const now = await currentStock(id);
  return now === null ? { ok: false, reason: "missing" } : { ok: false, reason: "out-of-range", stock: now };
}
