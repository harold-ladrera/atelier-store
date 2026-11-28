import { asc, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { categories, products } from "@/db/schema";

/** Storefront view of a product — decoupled from DB column naming. */
export type Product = {
  slug: string;
  name: string;
  category: { slug: string; name: string };
  /** USD cents. */
  priceCents: number;
  /** Original price in cents when on sale; null otherwise. */
  compareAtPriceCents: number | null;
  colors: number;
  badge: "New" | "Sale" | "Limited" | null;
  imageUrl: string;
  description: string;
  details: string[];
  /** Units available; 0 means sold out. */
  stock: number;
};

/** Storefront view of a category; its slug is the /collections/[slug] segment. */
export type Category = Product["category"];

/** Cache tag for all catalog reads; `revalidateTag(PRODUCTS_TAG)` after writes. */
export const PRODUCTS_TAG = "products";

const productColumns = {
  slug: products.slug,
  name: products.name,
  category: { slug: categories.slug, name: categories.name },
  priceCents: products.priceCents,
  compareAtPriceCents: products.compareAtPriceCents,
  colors: products.colors,
  badge: products.badge,
  imageUrl: products.imageUrl,
  description: products.description,
  details: products.details,
  stock: products.stock,
};

const selectProducts = () =>
  db.select(productColumns).from(products).innerJoin(categories, eq(products.categoryId, categories.id));

export async function getProduct(slug: string): Promise<Product | null> {
  "use cache";
  cacheTag(PRODUCTS_TAG);
  cacheLife("hours");

  const [row] = await selectProducts().where(eq(products.slug, slug)).limit(1);
  return row ?? null;
}

export async function getProductSlugs(): Promise<string[]> {
  "use cache";
  cacheTag(PRODUCTS_TAG);
  cacheLife("hours");

  const rows = await db.select({ slug: products.slug }).from(products).orderBy(asc(products.slug));
  return rows.map((r) => r.slug);
}

export async function getNewArrivals(limit = 8): Promise<Product[]> {
  "use cache";
  cacheTag(PRODUCTS_TAG);
  cacheLife("hours");

  return selectProducts().orderBy(desc(products.createdAt), asc(products.id)).limit(limit);
}

/** All categories, in catalog (insertion) order. */
export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheTag(PRODUCTS_TAG);
  cacheLife("hours");

  return db
    .select({ slug: categories.slug, name: categories.name })
    .from(categories)
    .orderBy(asc(categories.id));
}

export async function getCategory(slug: string): Promise<Category | null> {
  "use cache";
  cacheTag(PRODUCTS_TAG);
  cacheLife("hours");

  const [row] = await db
    .select({ slug: categories.slug, name: categories.name })
    .from(categories)
    .where(eq(categories.slug, slug))
    .limit(1);
  return row ?? null;
}

/** Products in a category, newest first. */
export async function getProductsByCategory(slug: string): Promise<Product[]> {
  "use cache";
  cacheTag(PRODUCTS_TAG);
  cacheLife("hours");

  return selectProducts()
    .where(eq(categories.slug, slug))
    .orderBy(desc(products.createdAt), asc(products.id));
}

/** Hand-picked products, returned in the order given; unknown slugs are skipped. */
export async function getProductsBySlugs(slugs: string[]): Promise<Product[]> {
  "use cache";
  cacheTag(PRODUCTS_TAG);
  cacheLife("hours");

  if (slugs.length === 0) return [];
  const rows = await selectProducts().where(inArray(products.slug, slugs));
  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  return slugs.flatMap((s) => bySlug.get(s) ?? []);
}

/** Same-category pieces first, then the rest of the catalog, excluding `slug`. */
export async function getRelatedProducts(slug: string, limit = 4): Promise<Product[]> {
  "use cache";
  cacheTag(PRODUCTS_TAG);
  cacheLife("hours");

  const categoryId = db
    .select({ id: products.categoryId })
    .from(products)
    .where(eq(products.slug, slug));

  return selectProducts()
    .where(ne(products.slug, slug))
    .orderBy(
      desc(sql`${products.categoryId} = (${categoryId})`),
      desc(products.createdAt),
      asc(products.id),
    )
    .limit(limit);
}
