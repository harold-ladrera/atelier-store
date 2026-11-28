"use server";

import { z } from "zod";
import {
  getLiveStock,
  MAX_CART_LINES,
  MAX_LINE_QUANTITY,
  readCart,
  slugSchema,
  writeCart,
  type StoredLine,
} from "@/lib/cart";

// Forms send only a slug and a quantity. Prices and stock always come from the
// database; setting the cookie re-renders the current page and the header badge.

export type BagActionState = { status: "idle" | "ok" | "error"; message: string };

const addSchema = z.object({
  slug: slugSchema,
  quantity: z.coerce.number().int().min(1).max(MAX_LINE_QUANTITY).default(1),
});
const updateSchema = z.object({
  slug: slugSchema,
  quantity: z.coerce.number().int().min(0).max(1000),
});
const removeSchema = z.object({ slug: slugSchema });

const invalid: BagActionState = { status: "error", message: "Something went wrong. Please try again." };
const available = (n: number) => `Only ${n} ${n === 1 ? "piece" : "pieces"} available`;
const limitFor = (stock: number) => Math.min(stock, MAX_LINE_QUANTITY);

/**
 * The stored bag reconciled with live stock, so every write also saves any
 * clamping the bag page has been showing. Unknown products are dropped; sold-out
 * lines are kept (the bag page flags them) until the customer removes them.
 */
async function loadCart(extraSlug?: string) {
  const stored = await readCart();
  const slugs = stored.map((l) => l.slug);
  if (extraSlug && !slugs.includes(extraSlug)) slugs.push(extraSlug);
  const stock = await getLiveStock(slugs);

  const cart = stored.flatMap((l): StoredLine[] => {
    const s = stock.get(l.slug);
    if (s === undefined) return [];
    return [{ slug: l.slug, quantity: s > 0 ? Math.min(l.quantity, limitFor(s)) : l.quantity }];
  });
  return { cart, stock };
}

export async function addToBag(_prev: BagActionState, formData: FormData): Promise<BagActionState> {
  const parsed = addSchema.safeParse({
    slug: formData.get("slug"),
    quantity: formData.get("quantity") ?? undefined,
  });
  if (!parsed.success) return invalid;
  const { slug, quantity } = parsed.data;

  const { cart, stock: stockBySlug } = await loadCart(slug);
  const stock = stockBySlug.get(slug);
  if (stock === undefined) return { status: "error", message: "This piece is no longer available." };
  if (stock <= 0) return { status: "error", message: "Sold out." };

  const limit = limitFor(stock);
  const existing = cart.find((l) => l.slug === slug);
  const current = existing?.quantity ?? 0;

  if (!existing && cart.length >= MAX_CART_LINES) {
    return { status: "error", message: "Your bag is full. Remove a piece to add another." };
  }
  if (current >= limit) {
    await writeCart(cart);
    return { status: "error", message: `${available(limit)} — they're already in your bag.` };
  }

  const next = Math.min(current + quantity, limit);
  await writeCart(
    existing
      ? cart.map((l) => (l.slug === slug ? { ...l, quantity: next } : l))
      : [...cart, { slug, quantity: next }],
  );

  return next < current + quantity
    ? { status: "ok", message: `${available(limit)}. Your bag has been updated.` }
    : { status: "ok", message: "Added to bag." };
}

export async function updateQuantity(_prev: BagActionState, formData: FormData): Promise<BagActionState> {
  const parsed = updateSchema.safeParse({ slug: formData.get("slug"), quantity: formData.get("quantity") });
  if (!parsed.success) return invalid;
  const { slug, quantity } = parsed.data;

  const { cart, stock: stockBySlug } = await loadCart();
  const without = cart.filter((l) => l.slug !== slug);
  if (without.length === cart.length) {
    await writeCart(cart);
    return { status: "idle", message: "" };
  }

  if (quantity === 0) {
    await writeCart(without);
    return { status: "ok", message: "" };
  }

  const stock = stockBySlug.get(slug) ?? 0;
  if (stock <= 0) {
    await writeCart(without);
    return { status: "error", message: "This piece has sold out and was removed from your bag." };
  }

  const limit = limitFor(stock);
  const next = Math.min(quantity, limit);
  await writeCart(cart.map((l) => (l.slug === slug ? { ...l, quantity: next } : l)));

  return next < quantity ? { status: "error", message: `${available(limit)}.` } : { status: "ok", message: "" };
}

export async function removeFromBag(_prev: BagActionState, formData: FormData): Promise<BagActionState> {
  const parsed = removeSchema.safeParse({ slug: formData.get("slug") });
  if (!parsed.success) return invalid;

  const { cart } = await loadCart();
  await writeCart(cart.filter((l) => l.slug !== parsed.data.slug));
  return { status: "ok", message: "" };
}
