import { eq } from "drizzle-orm";
import { revalidateTag } from "next/cache";
import { db } from "@/db";
import { stripeEvents } from "@/db/schema";
import { env } from "@/lib/env";
import { applyCheckoutSessionEvent, isCheckoutSessionEvent } from "@/lib/orders";
import { PRODUCTS_TAG } from "@/lib/products";
import { getStripe, type Stripe } from "@/lib/stripe";

/**
 * Stripe webhook endpoint: the only source of payment confirmation. Orders
 * become `processing` or `paid` here and nowhere else — never from a browser
 * redirect.
 *
 * Authenticated by the `Stripe-Signature` header (no session; `src/proxy.ts`
 * doesn't match /api). Handles only the Checkout Session events our flow uses:
 * completed, async_payment_succeeded, async_payment_failed and expired.
 *
 *   400 → missing or invalid signature: nothing is read or written.
 *   500 → our failure; Stripe retries with backoff for up to 3 days.
 *   200 → applied, ignored (other event types or foreign sessions), or a duplicate.
 */
export async function POST(request: Request) {
  if (!env.STRIPE_SECRET_KEY || !env.STRIPE_WEBHOOK_SECRET) {
    console.error("[stripe webhook] STRIPE_SECRET_KEY / STRIPE_WEBHOOK_SECRET not set");
    return new Response("Webhook not configured", { status: 500 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response("Missing signature", { status: 400 });

  // Verify before parsing: the signature covers the exact raw bytes, and the
  // check also rejects events older than the SDK's 5-minute tolerance (replays).
  const body = await request.text();
  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(body, signature, env.STRIPE_WEBHOOK_SECRET);
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  if (!isCheckoutSessionEvent(event.type)) return Response.json({ received: true, ignored: true });

  // Duplicate delivery: Stripe may send the same event more than once, or
  // retry one we've already handled. An event id we've recorded is skipped.
  const [seen] = await db
    .select({ id: stripeEvents.id })
    .from(stripeEvents)
    .where(eq(stripeEvents.id, event.id))
    .limit(1);
  if (seen) return Response.json({ received: true, duplicate: true });

  let stockChanged = false;
  try {
    const session = event.data.object as Stripe.Checkout.Session;
    ({ stockChanged } = await applyCheckoutSessionEvent(event.type, session));
  } catch (error) {
    console.error(`[stripe webhook] Failed to apply ${event.type} ${event.id}`, error);
    return new Response("Processing failed", { status: 500 });
  }

  // Recorded only after the effect: a crash in between means Stripe retries,
  // never a lost event. Two concurrent deliveries can both get this far, which
  // is safe because every transition is guarded on the order's current status.
  await db.insert(stripeEvents).values({ id: event.id, type: event.type }).onConflictDoNothing();
  if (stockChanged) revalidateTag(PRODUCTS_TAG, "max");

  return Response.json({ received: true });
}
