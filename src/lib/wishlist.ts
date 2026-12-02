// Wishlist data layer. Saved pieces live in `wishlist_items` (signed-in
// customers only) and are never cached: they're per-user request data, so
// callers that read them must sit inside <Suspense>.
import { and, desc, eq, inArray } from "drizzle-orm";
import { cookies } from "next/headers";
import { cache } from "react";
import { db } from "@/db";
import { products, wishlistItems } from "@/db/schema";
import { getSession } from "@/lib/auth/session";
import { slugSchema } from "@/lib/cart";
import { env } from "@/lib/env";

/**
 * Holds the one piece a signed-out shopper tried to save, so it can be saved
 * once they sign in (see `claimPendingWishlist`). Slug only.
 */
export const WISHLIST_PENDING_COOKIE = "atelier_wishlist_pending";
const PENDING_MAX_AGE = 60 * 10;

/** Saved slugs, newest first. */
export async function getWishlistForUser(userId: string): Promise<string[]> {
  const rows = await db
    .select({ slug: products.slug })
    .from(wishlistItems)
    .innerJoin(products, eq(wishlistItems.productId, products.id))
    .where(eq(wishlistItems.userId, userId))
    .orderBy(desc(wishlistItems.createdAt), desc(wishlistItems.productId));
  return rows.map((r) => r.slug);
}

/**
 * The current visitor's saved slugs; empty when signed out. Deduped per
 * request, so every product card on a page shares one query.
 */
export const getWishlistSlugs = cache(async (): Promise<Set<string>> => {
  const session = await getSession();
  if (!session) return new Set();
  return new Set(await getWishlistForUser(session.user.id));
});

/** Idempotent. Returns false if no product has this slug. */
export async function addToWishlist(userId: string, slug: string): Promise<boolean> {
  const [product] = await db.select({ id: products.id }).from(products).where(eq(products.slug, slug)).limit(1);
  if (!product) return false;
  await db.insert(wishlistItems).values({ userId, productId: product.id }).onConflictDoNothing();
  return true;
}

/** Idempotent; only ever touches the customer's own rows. */
export async function removeFromWishlist(userId: string, slug: string): Promise<void> {
  await db
    .delete(wishlistItems)
    .where(
      and(
        eq(wishlistItems.userId, userId),
        inArray(wishlistItems.productId, db.select({ id: products.id }).from(products).where(eq(products.slug, slug))),
      ),
    );
}

/** Server Actions only. */
export async function setPendingWishlist(slug: string): Promise<void> {
  (await cookies()).set(WISHLIST_PENDING_COOKIE, slug, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    path: "/",
    maxAge: PENDING_MAX_AGE,
  });
}

/** Reads and clears the pending slug. Server Actions only. */
export async function takePendingWishlist(): Promise<string | null> {
  const store = await cookies();
  const raw = store.get(WISHLIST_PENDING_COOKIE)?.value;
  if (raw === undefined) return null;
  store.delete(WISHLIST_PENDING_COOKIE);
  const parsed = slugSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}
