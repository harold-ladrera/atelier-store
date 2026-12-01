// Inventory read for the admin area. Uncached and straight from the database,
// like src/lib/admin/catalog.ts: admins must see live stock.
//
// `stock` is what customers can buy. `held` is what open checkouts (pending or
// processing orders) have reserved: it's derived from their order lines, never
// stored, and returns to `stock` if the checkout expires or fails. On hand is
// their sum. Every export checks the admin role itself (`npm run check:admin`).
import { and, asc, eq, gt, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { categories, products } from "@/db/schema";
import { requireAdmin } from "@/lib/auth/session";
import { LOW_STOCK_THRESHOLD } from "@/lib/catalog";
import { heldUnitsSubquery } from "@/lib/inventory";
import type { ProductFilters } from "./validation";

export type InventoryRow = Awaited<ReturnType<typeof getInventory>>[number];

/** Every product with its available and held units, sold out and low stock first. */
export async function getInventory(filters: ProductFilters = {}) {
  await requireAdmin();

  const held = heldUnitsSubquery();

  const conditions = [
    filters.category ? eq(categories.slug, filters.category) : undefined,
    filters.stock === "out" ? eq(products.stock, 0) : undefined,
    filters.stock === "low" ? and(gt(products.stock, 0), lte(products.stock, LOW_STOCK_THRESHOLD)) : undefined,
  ];

  return db
    .select({
      id: products.id,
      slug: products.slug,
      name: products.name,
      imageUrl: products.imageUrl,
      category: categories.name,
      stock: products.stock,
      held: sql<number>`coalesce(${held.units}, 0)::int`,
    })
    .from(products)
    .innerJoin(categories, eq(products.categoryId, categories.id))
    .leftJoin(held, eq(held.productId, products.id))
    .where(and(...conditions))
    .orderBy(asc(products.stock), asc(products.name), asc(products.id));
}
