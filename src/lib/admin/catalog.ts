// Catalog reads for the admin area. Uncached and straight from the database
// (like getLiveStock in src/lib/cart.ts): admins must see live stock, not the
// storefront's hours-cached `'use cache'` reads from src/lib/products.ts.
//
// Every export checks the admin role itself, so a page that forgets its own
// check still can't leak data (`npm run check:admin` enforces this).
import { and, asc, count, desc, eq, gt, lte } from "drizzle-orm";
import { db } from "@/db";
import { categories, products } from "@/db/schema";
import { requireAdmin } from "@/lib/auth/session";
import { LOW_STOCK_THRESHOLD } from "@/lib/catalog";
import type { ProductFilters } from "./validation";

export type AdminProductRow = Awaited<ReturnType<typeof getAdminProducts>>[number];

/** Every product, newest first, optionally narrowed by category or stock level. */
export async function getAdminProducts(filters: ProductFilters = {}) {
  await requireAdmin();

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
      priceCents: products.priceCents,
      compareAtPriceCents: products.compareAtPriceCents,
      badge: products.badge,
      stock: products.stock,
    })
    .from(products)
    .innerJoin(categories, eq(products.categoryId, categories.id))
    .where(and(...conditions))
    .orderBy(desc(products.createdAt), desc(products.id));
}

/** One product with everything the edit form needs, or null. */
export async function getAdminProduct(id: number) {
  await requireAdmin();

  if (!Number.isSafeInteger(id) || id <= 0) return null;
  const [row] = await db
    .select({
      id: products.id,
      slug: products.slug,
      name: products.name,
      categoryId: products.categoryId,
      priceCents: products.priceCents,
      compareAtPriceCents: products.compareAtPriceCents,
      colors: products.colors,
      badge: products.badge,
      imageUrl: products.imageUrl,
      description: products.description,
      details: products.details,
      stock: products.stock,
      updatedAt: products.updatedAt,
    })
    .from(products)
    .where(eq(products.id, id))
    .limit(1);
  return row ?? null;
}

/** Every category with how many products it holds, for /admin/categories. */
export async function getAdminCategories() {
  await requireAdmin();

  return db
    .select({
      id: categories.id,
      slug: categories.slug,
      name: categories.name,
      productCount: count(products.id),
    })
    .from(categories)
    .leftJoin(products, eq(products.categoryId, categories.id))
    .groupBy(categories.id)
    .orderBy(asc(categories.name), asc(categories.id));
}

export type AdminCategoryRow = Awaited<ReturnType<typeof getAdminCategories>>[number];

/** Categories for the product form's select and the list filter. */
export async function getAdminCategoryOptions() {
  await requireAdmin();

  return db
    .select({ id: categories.id, slug: categories.slug, name: categories.name })
    .from(categories)
    .orderBy(asc(categories.name));
}
