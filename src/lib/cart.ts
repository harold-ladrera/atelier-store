// Shopping bag data layer. The bag lives in one httpOnly cookie that holds only
// product slugs and quantities: names, prices and stock are always re-read from
// the database, so a tampered cookie can't change what anything costs.
//
// Reads of the cookie are request data: callers must sit inside <Suspense>.
import { inArray } from "drizzle-orm";
import { cookies } from "next/headers";
import { cache } from "react";
import { z } from "zod";
import { db } from "@/db";
import { products } from "@/db/schema";
import { env } from "@/lib/env";
import { getProductsBySlugs, type Product } from "@/lib/products";

export const CART_COOKIE = "atelier_bag";
/** Distinct products a bag can hold; keeps the cookie well under 4 KB. */
export const MAX_CART_LINES = 50;
/** Sanity bound for a single line, independent of stock. */
export const MAX_LINE_QUANTITY = 99;

export const slugSchema = z.string().trim().min(1).max(200);

const storedLineSchema = z.object({ s: slugSchema, q: z.number().int().min(1).max(MAX_LINE_QUANTITY) });
const storedCartSchema = z.array(storedLineSchema).max(MAX_CART_LINES);

/** What the cookie stores. Never prices. */
export type StoredLine = { slug: string; quantity: number };

export type CartIssue = "sold-out" | "reduced" | null;

export type CartLine = {
  product: Product;
  /** Quantity being bought: the stored quantity clamped to current stock. */
  quantity: number;
  /** Most this line can be raised to right now. */
  maxQuantity: number;
  lineTotalCents: number;
  /** "reduced": stock fell below what was in the bag. "sold-out": excluded from the subtotal. */
  issue: CartIssue;
};

export type Cart = {
  lines: CartLine[];
  /** Units across purchasable lines. */
  itemCount: number;
  /** USD cents, computed server-side from current prices. */
  subtotalCents: number;
};

/** The bag as stored. Corrupt or tampered cookies read as an empty bag. */
export async function readCart(): Promise<StoredLine[]> {
  const raw = (await cookies()).get(CART_COOKIE)?.value;
  if (!raw) return [];

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return [];
  }
  const parsed = storedCartSchema.safeParse(json);
  if (!parsed.success) return [];

  // First occurrence wins if a slug repeats.
  const seen = new Set<string>();
  return parsed.data.flatMap(({ s, q }) => {
    if (seen.has(s)) return [];
    seen.add(s);
    return [{ slug: s, quantity: q }];
  });
}

/** Persist the bag; an empty bag deletes the cookie. Server Actions only. */
export async function writeCart(lines: StoredLine[]): Promise<void> {
  const store = await cookies();
  const kept = lines.filter((l) => l.quantity > 0).slice(0, MAX_CART_LINES);
  if (kept.length === 0) {
    store.delete(CART_COOKIE);
    return;
  }
  store.set(CART_COOKIE, JSON.stringify(kept.map((l) => ({ s: l.slug, q: l.quantity }))), {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

/**
 * Current stock straight from the database, bypassing the `products` cache.
 * Mutations validate against this so a stale cached catalog can never let a
 * quantity above real stock into the bag.
 */
export async function getLiveStock(slugs: string[]): Promise<Map<string, number>> {
  if (slugs.length === 0) return new Map();
  const rows = await db
    .select({ slug: products.slug, stock: products.stock })
    .from(products)
    .where(inArray(products.slug, slugs));
  return new Map(rows.map((r) => [r.slug, r.stock]));
}

/** What checkout needs about a product, read live from PostgreSQL. */
export type CheckoutProduct = {
  id: number;
  slug: string;
  name: string;
  imageUrl: string;
  priceCents: number;
  stock: number;
};

/**
 * Prices and stock straight from the database, bypassing the `products` cache.
 * Checkout charges from these values only; nothing from the client or the
 * cached catalog decides what an order costs.
 */
export async function getCheckoutProducts(slugs: string[]): Promise<Map<string, CheckoutProduct>> {
  if (slugs.length === 0) return new Map();
  const rows = await db
    .select({
      id: products.id,
      slug: products.slug,
      name: products.name,
      imageUrl: products.imageUrl,
      priceCents: products.priceCents,
      stock: products.stock,
    })
    .from(products)
    .where(inArray(products.slug, slugs));
  return new Map(rows.map((r) => [r.slug, r]));
}

/**
 * The bag priced from current catalog data. Unknown products are dropped.
 * Deduped per request, so the header badge and the bag page agree.
 */
export const getCart = cache(async (): Promise<Cart> => {
  const stored = await readCart();
  const found = await getProductsBySlugs(stored.map((l) => l.slug));
  const bySlug = new Map(found.map((p) => [p.slug, p]));

  const lines = stored.flatMap(({ slug, quantity: stored }): CartLine[] => {
    const product = bySlug.get(slug);
    if (!product) return [];

    const maxQuantity = Math.min(Math.max(product.stock, 0), MAX_LINE_QUANTITY);
    const quantity = Math.min(stored, maxQuantity);
    const issue: CartIssue = maxQuantity === 0 ? "sold-out" : quantity < stored ? "reduced" : null;

    return [{ product, quantity, maxQuantity, lineTotalCents: product.priceCents * quantity, issue }];
  });

  return {
    lines,
    itemCount: lines.reduce((n, l) => n + l.quantity, 0),
    subtotalCents: lines.reduce((sum, l) => sum + l.lineTotalCents, 0),
  };
});
