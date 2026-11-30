"use server";

import { randomUUID } from "node:crypto";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { getCheckoutProducts, MAX_LINE_QUANTITY, readCart, writeCart, type StoredLine } from "@/lib/cart";
import { env } from "@/lib/env";
import {
  attachCheckoutSession,
  CHECKOUT_TTL_MS,
  closeOpenCheckouts,
  releaseOrder,
  reserveOrder,
  type OrderLine,
} from "@/lib/orders";
import { PRODUCTS_TAG } from "@/lib/products";
import { CHECKOUT_INTEGRATION_ID, getStripe, isStripeConfigured } from "@/lib/stripe";

export type CheckoutState = { message: string };

const failed: CheckoutState = { message: "We couldn't start checkout. Please try again." };
const changed: CheckoutState = {
  message: "Availability changed and we've updated your bag. Please review it and check out again.",
};

/**
 * The bag reconciled with live database stock and prices. `lines` is what
 * would be charged; `cart` is the bag to save back if anything had to change.
 */
async function priceBag() {
  const stored = await readCart();
  const live = await getCheckoutProducts(stored.map((l) => l.slug));

  const cart: StoredLine[] = [];
  const lines: OrderLine[] = [];
  const soldOut: string[] = [];
  let adjusted = false;

  for (const { slug, quantity } of stored) {
    const product = live.get(slug);
    if (!product) {
      adjusted = true; // No longer in the catalog.
      continue;
    }
    if (product.stock <= 0) {
      soldOut.push(product.name);
      cart.push({ slug, quantity }); // Kept, so the bag page can flag it.
      continue;
    }
    const capped = Math.min(quantity, product.stock, MAX_LINE_QUANTITY);
    if (capped < quantity) adjusted = true;
    cart.push({ slug, quantity: capped });
    lines.push({
      productId: product.id,
      slug,
      name: product.name,
      imageUrl: product.imageUrl,
      unitPriceCents: product.priceCents,
      quantity: capped,
    });
  }

  return { cart, lines, soldOut, adjusted, empty: stored.length === 0 };
}

/**
 * Starts Stripe Checkout for the signed-in customer's bag. The form posts
 * nothing: products, quantities and prices come from the bag cookie and the
 * database, and stock is reserved before the customer reaches Stripe.
 */
export async function startCheckout(): Promise<CheckoutState> {
  const { user } = await requireUser("/bag");
  if (!isStripeConfigured()) return { message: "Checkout is unavailable right now. Please try again later." };

  // Stock check 1: reconcile the bag with live stock and prices.
  const bag = await priceBag();
  if (bag.empty) return { message: "Your bag is empty." };
  if (bag.soldOut.length > 0 || bag.adjusted) await writeCart(bag.cart);
  if (bag.soldOut.length > 0) {
    return { message: `${bag.soldOut.join(", ")} sold out. Remove sold-out pieces to check out.` };
  }
  if (bag.adjusted) return changed;
  if (bag.lines.length === 0) return { message: "Your bag is empty." };

  // Release this customer's earlier open checkouts before reserving again.
  let stockChanged = false;
  try {
    stockChanged = await closeOpenCheckouts(user.id);
  } catch (error) {
    console.error("[checkout] Couldn't close earlier checkouts", error);
    return failed;
  }

  // Stock check 2: reserve atomically. Fails as a whole if stock moved since check 1.
  const orderId = randomUUID();
  const expiresAt = new Date(Date.now() + CHECKOUT_TTL_MS);
  const reservation = await reserveOrder({ id: orderId, userId: user.id, lines: bag.lines, expiresAt });
  if (reservation === "insufficient-stock") {
    const fresh = await priceBag();
    await writeCart(fresh.cart);
    if (stockChanged) updateTag(PRODUCTS_TAG);
    return changed;
  }
  updateTag(PRODUCTS_TAG);

  let url: string;
  let sessionId: string;
  try {
    const session = await getStripe().checkout.sessions.create(
      {
        mode: "payment",
        client_reference_id: orderId,
        metadata: { orderId },
        payment_intent_data: { metadata: { orderId } },
        customer_email: user.email,
        line_items: bag.lines.map((l) => ({
          quantity: l.quantity,
          price_data: {
            currency: "usd",
            unit_amount: l.unitPriceCents,
            product_data: { name: l.name, images: [l.imageUrl], metadata: { slug: l.slug } },
          },
        })),
        shipping_address_collection: { allowed_countries: ["US"] },
        // Charge exactly the USD total we computed, so it can be checked on confirmation.
        adaptive_pricing: { enabled: false },
        expires_at: Math.floor(expiresAt.getTime() / 1000),
        // {CHECKOUT_SESSION_ID} is filled in by Stripe; it must stay unencoded.
        success_url: `${env.BETTER_AUTH_URL}/checkout/complete?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${env.BETTER_AUTH_URL}/checkout/cancel?order=${orderId}`,
        integration_identifier: CHECKOUT_INTEGRATION_ID,
      },
      { idempotencyKey: `checkout-session-${orderId}` },
    );
    if (!session.url) throw new Error(`Checkout Session ${session.id} has no URL`);
    url = session.url;
    sessionId = session.id;
  } catch (error) {
    // No payable session exists, so the reservation can safely be returned.
    console.error("[checkout] Couldn't create Checkout Session", error);
    await releaseOrder(orderId, "failed");
    updateTag(PRODUCTS_TAG);
    return failed;
  }

  // Outside the try: once a session exists, never release its stock here. If
  // this write fails, webhooks still find the order through session metadata.
  await attachCheckoutSession(orderId, sessionId);
  redirect(url);
}
