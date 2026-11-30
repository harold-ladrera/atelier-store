// Order lifecycle for Stripe Checkout. The database is the source of truth for
// what an order contains and costs; Stripe only tells us whether it was paid.
//
// Payment state changes only through applyCheckoutSessionEvent(), called by the
// signature-verified webhook. Every state change here is a single guarded
// statement (or one neon-http batch, which runs as a transaction), so
// concurrent or repeated calls — duplicate webhook deliveries, a cancel racing
// an expiry event, a double-clicked checkout — are safe: status only moves
// forward and reserved stock is returned at most once.
import { and, desc, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { orderItems, orders, products, type OrderShippingAddress, type OrderStatus } from "@/db/schema";
import { getStripe, type Stripe } from "@/lib/stripe";

/** How long a Checkout Session (and its stock reservation) stays open. Stripe's minimum is 30 minutes. */
export const CHECKOUT_TTL_MS = 31 * 60 * 1000;

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isOrderId = (value: unknown): value is string => typeof value === "string" && uuidPattern.test(value);

export type OrderLine = {
  productId: number;
  slug: string;
  name: string;
  imageUrl: string;
  unitPriceCents: number;
  quantity: number;
};

/** Result of a lifecycle step. `stockChanged` tells the caller to revalidate the catalog. */
export type OrderChange = { status: OrderStatus | null; stockChanged: boolean };
const unchanged = (status: OrderStatus | null = null): OrderChange => ({ status, stockChanged: false });

const isConstraintError = (error: unknown, constraint: string): boolean => {
  for (let e: unknown = error; e && typeof e === "object"; e = (e as { cause?: unknown }).cause) {
    if ((e as { constraint?: unknown }).constraint === constraint) return true;
  }
  return false;
};

/**
 * Creates a pending order and reserves its stock in one transaction. If any
 * product no longer has enough stock, the `products_stock_nonneg` CHECK fails
 * and nothing is written.
 */
export async function reserveOrder(input: {
  id: string;
  userId: string;
  lines: OrderLine[];
  expiresAt: Date;
}): Promise<"reserved" | "insufficient-stock"> {
  const { id, userId, lines, expiresAt } = input;
  const subtotalCents = lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);

  try {
    await db.batch([
      db.insert(orders).values({ id, userId, subtotalCents, totalCents: subtotalCents, expiresAt }),
      db.insert(orderItems).values(
        lines.map((l) => ({
          orderId: id,
          productId: l.productId,
          productSlug: l.slug,
          productName: l.name,
          imageUrl: l.imageUrl,
          unitPriceCents: l.unitPriceCents,
          quantity: l.quantity,
          lineTotalCents: l.unitPriceCents * l.quantity,
        })),
      ),
      ...lines.map((l) =>
        db
          .update(products)
          .set({ stock: sql`${products.stock} - ${l.quantity}` })
          .where(eq(products.id, l.productId)),
      ),
    ]);
    return "reserved";
  } catch (error) {
    if (isConstraintError(error, "products_stock_nonneg")) return "insufficient-stock";
    throw error;
  }
}

/** Records the Checkout Session created for a pending order. */
export async function attachCheckoutSession(orderId: string, sessionId: string): Promise<void> {
  await db
    .update(orders)
    .set({ stripeCheckoutSessionId: sessionId })
    .where(and(eq(orders.id, orderId), isNull(orders.stripeCheckoutSessionId)));
}

/**
 * Ends an unpaid order and returns its reserved stock. A no-op unless the order
 * is still pending or processing, so it can never restock twice or touch a paid order.
 */
export async function releaseOrder(orderId: string, status: "expired" | "failed"): Promise<OrderChange> {
  const result = await db.execute<{ released: number }>(sql`
    WITH released AS (
      UPDATE orders
      SET status = ${status}::order_status, stock_released_at = now(), updated_at = now()
      WHERE id = ${orderId} AND status IN ('pending', 'processing')
      RETURNING id
    ), restocked AS (
      UPDATE products p
      SET stock = p.stock + oi.quantity
      FROM order_items oi JOIN released r ON oi.order_id = r.id
      WHERE p.id = oi.product_id
      RETURNING p.id
    )
    SELECT (SELECT count(*) FROM released)::int AS released, (SELECT count(*) FROM restocked)::int AS restocked
  `);
  return result.rows[0]?.released ? { status, stockChanged: true } : unchanged();
}

const paymentIntentId = (session: Stripe.Checkout.Session) =>
  typeof session.payment_intent === "string" ? session.payment_intent : (session.payment_intent?.id ?? null);

function contactDetails(session: Stripe.Checkout.Session) {
  const shipping = session.collected_information?.shipping_details ?? null;
  const address: OrderShippingAddress | null = shipping
    ? {
        line1: shipping.address.line1,
        line2: shipping.address.line2,
        city: shipping.address.city,
        state: shipping.address.state,
        postalCode: shipping.address.postal_code,
        country: shipping.address.country,
      }
    : null;
  return {
    email: session.customer_details?.email ?? null,
    shippingName: shipping?.name ?? null,
    shippingAddress: address,
  };
}

/**
 * Finds the order a Checkout Session belongs to and checks the session is the
 * one we created for it, for the amount we computed. Returns null (and logs)
 * for anything that doesn't match.
 */
async function orderForSession(session: Stripe.Checkout.Session) {
  const orderId = session.metadata?.orderId ?? session.client_reference_id;
  if (!isOrderId(orderId)) {
    console.error(`[orders] Checkout Session ${session.id} has no order id`);
    return null;
  }
  const [order] = await db
    .select({
      id: orders.id,
      status: orders.status,
      totalCents: orders.totalCents,
      stripeCheckoutSessionId: orders.stripeCheckoutSessionId,
    })
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);

  if (!order) {
    console.error(`[orders] Checkout Session ${session.id} references unknown order ${orderId}`);
    return null;
  }
  if (order.stripeCheckoutSessionId && order.stripeCheckoutSessionId !== session.id) {
    console.error(`[orders] Checkout Session ${session.id} doesn't match order ${order.id}`);
    return null;
  }
  if (session.mode !== "payment" || session.currency !== "usd" || session.amount_total !== order.totalCents) {
    console.error(
      `[orders] Checkout Session ${session.id} amount ${session.amount_total} ${session.currency} doesn't match order ${order.id} (${order.totalCents} usd)`,
    );
    return null;
  }
  return order;
}

/** The Checkout Session events our checkout flow handles. Anything else is ignored. */
export const CHECKOUT_SESSION_EVENTS = [
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "checkout.session.async_payment_failed",
  "checkout.session.expired",
] as const;
export type CheckoutSessionEvent = (typeof CHECKOUT_SESSION_EVENTS)[number];

export const isCheckoutSessionEvent = (type: string): type is CheckoutSessionEvent =>
  (CHECKOUT_SESSION_EVENTS as readonly string[]).includes(type);

/**
 * Applies a confirmed Stripe event to its order. Call this only with an event
 * whose signature has been verified (the webhook route): it is the only path
 * by which an order becomes `processing` or `paid`.
 *
 * Every transition is guarded on the current status, so a redelivered or
 * out-of-order event is a no-op.
 */
export async function applyCheckoutSessionEvent(
  type: CheckoutSessionEvent,
  session: Stripe.Checkout.Session,
): Promise<OrderChange> {
  const order = await orderForSession(session);
  if (!order) return unchanged();

  switch (type) {
    case "checkout.session.expired":
      // The customer never completed Checkout; the session can no longer be paid.
      return releaseOrder(order.id, "expired");

    case "checkout.session.async_payment_failed":
      // A delayed payment method (e.g. a bank debit) was declined after Checkout completed.
      return releaseOrder(order.id, "failed");

    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      if (session.payment_status === "paid") return markPaid(order.id, session);
      if (type === "checkout.session.completed" && session.payment_status === "unpaid") {
        return markProcessing(order.id, session);
      }
      console.error(`[orders] ${type} for ${session.id} has payment_status ${session.payment_status}`);
      return unchanged(order.status);
  }
}

/** Checkout completed with a delayed payment method; keep the reservation until it settles. */
async function markProcessing(orderId: string, session: Stripe.Checkout.Session): Promise<OrderChange> {
  const updated = await db
    .update(orders)
    .set({
      status: "processing",
      stripeCheckoutSessionId: session.id,
      stripePaymentIntentId: paymentIntentId(session),
      ...contactDetails(session),
    })
    .where(and(eq(orders.id, orderId), eq(orders.status, "pending")))
    .returning({ status: orders.status });
  return unchanged(updated[0]?.status ?? null);
}

async function markPaid(orderId: string, session: Stripe.Checkout.Session): Promise<OrderChange> {
  const piId = paymentIntentId(session);
  if (!piId) {
    console.error(`[orders] Paid Checkout Session ${session.id} has no payment intent`);
    return unchanged();
  }
  const paid = {
    status: "paid" as const,
    paidAt: new Date(),
    stripeCheckoutSessionId: session.id,
    stripePaymentIntentId: piId,
    ...contactDetails(session),
  };

  const updated = await db
    .update(orders)
    .set(paid)
    .where(and(eq(orders.id, orderId), inArray(orders.status, ["pending", "processing"])))
    .returning({ id: orders.id });
  if (updated.length > 0) return unchanged("paid");

  // Payment arrived for an order whose reservation was already returned (it
  // shouldn't: we only release after Stripe confirms the session can't be
  // paid). Take the stock again if it's there; otherwise flag for a refund.
  try {
    const result = await db.execute<{ id: string }>(sql`
      WITH reclaimed AS (
        UPDATE orders
        SET status = 'paid', paid_at = now(), stock_released_at = NULL, updated_at = now(),
            stripe_checkout_session_id = ${session.id}, stripe_payment_intent_id = ${piId},
            email = ${paid.email}, shipping_name = ${paid.shippingName},
            shipping_address = ${paid.shippingAddress ? JSON.stringify(paid.shippingAddress) : null}::jsonb
        WHERE id = ${orderId} AND status IN ('expired', 'failed')
        RETURNING id
      ), restocked AS (
        UPDATE products p
        SET stock = p.stock - oi.quantity
        FROM order_items oi JOIN reclaimed r ON oi.order_id = r.id
        WHERE p.id = oi.product_id
        RETURNING p.id
      )
      SELECT id FROM reclaimed
    `);
    if (result.rows.length > 0) {
      console.warn(`[orders] Order ${orderId} was paid after its reservation was released; stock reclaimed`);
      return { status: "paid", stockChanged: true };
    }
    return unchanged("paid"); // Already paid: a duplicate.
  } catch (error) {
    if (!isConstraintError(error, "products_stock_nonneg")) throw error;
    console.error(
      `[orders] REFUND NEEDED: order ${orderId} was paid (${piId}) but its stock is no longer available`,
    );
    return unchanged();
  }
}

/**
 * Closes an unpaid order the customer has walked away from: expires its
 * Checkout Session so it can no longer be paid, and returns the stock once
 * Stripe confirms the session is expired.
 *
 * This never confirms a payment. If the session was completed, the order is
 * left alone for the webhook's `checkout.session.completed` to settle.
 */
export async function closeCheckout(order: {
  id: string;
  stripeCheckoutSessionId: string | null;
}): Promise<OrderChange> {
  if (!order.stripeCheckoutSessionId) return releaseOrder(order.id, "failed");

  const stripe = getStripe();
  let session: Stripe.Checkout.Session;
  try {
    session = await stripe.checkout.sessions.expire(order.stripeCheckoutSessionId);
  } catch {
    // Not open any more (completed, or already expired): check which.
    session = await stripe.checkout.sessions.retrieve(order.stripeCheckoutSessionId);
  }
  if (session.status !== "expired") return unchanged(); // Completed: the webhook decides.

  // Stripe also sends checkout.session.expired for this; releasing now just
  // frees the stock sooner, and the event becomes a no-op.
  return (await orderForSession(session)) ? releaseOrder(order.id, "expired") : unchanged();
}

/** A grace period before an order with no session is treated as abandoned mid-creation. */
const SESSIONLESS_GRACE_MS = 2 * 60 * 1000;

/**
 * Closes a customer's earlier open checkouts so repeated attempts don't pile
 * up reservations. Returns whether any stock was returned.
 */
export async function closeOpenCheckouts(userId: string): Promise<boolean> {
  const open = await db
    .select({ id: orders.id, stripeCheckoutSessionId: orders.stripeCheckoutSessionId })
    .from(orders)
    .where(
      and(
        eq(orders.userId, userId),
        eq(orders.status, "pending"),
        or(
          sql`${orders.stripeCheckoutSessionId} IS NOT NULL`,
          lt(orders.createdAt, new Date(Date.now() - SESSIONLESS_GRACE_MS)),
        ),
      ),
    );

  let stockChanged = false;
  for (const order of open) {
    const change = await closeCheckout(order);
    stockChanged ||= change.stockChanged;
  }
  return stockChanged;
}

/** Pending orders whose session expired over `graceMs` ago: webhooks that never arrived. */
export async function getStalePendingOrders(graceMs = 60 * 60 * 1000) {
  return db
    .select({ id: orders.id, stripeCheckoutSessionId: orders.stripeCheckoutSessionId })
    .from(orders)
    .where(and(eq(orders.status, "pending"), lt(orders.expiresAt, new Date(Date.now() - graceMs))));
}

// ── Reads for the customer's account ───────────────────────────────────────

export async function getOrdersForUser(userId: string, { limit = 50 }: { limit?: number } = {}) {
  return db.query.orders.findMany({
    // Abandoned checkouts (expired, or failed before Stripe saw a payment) aren't orders to the customer.
    where: and(
      eq(orders.userId, userId),
      or(
        inArray(orders.status, ["pending", "processing", "paid"]),
        and(eq(orders.status, "failed"), sql`${orders.stripePaymentIntentId} IS NOT NULL`),
      ),
    ),
    orderBy: [desc(orders.createdAt)],
    columns: { id: true, status: true, totalCents: true, createdAt: true, paidAt: true },
    with: { items: { columns: { quantity: true, productName: true, imageUrl: true } } },
    limit,
  });
}

/** An order with its lines, only if it belongs to `userId`. */
export async function getOrderForUser(orderId: string, userId: string) {
  if (!isOrderId(orderId)) return null;
  const order = await db.query.orders.findFirst({
    where: and(eq(orders.id, orderId), eq(orders.userId, userId)),
    with: { items: { orderBy: [orderItems.id] } },
  });
  return order ?? null;
}

/** A still-pending order, only if it belongs to `userId`. */
export async function getOpenOrderForUser(orderId: unknown, userId: string) {
  if (!isOrderId(orderId)) return null;
  const [order] = await db
    .select({ id: orders.id, stripeCheckoutSessionId: orders.stripeCheckoutSessionId })
    .from(orders)
    .where(and(eq(orders.id, orderId), eq(orders.userId, userId), eq(orders.status, "pending")))
    .limit(1);
  return order ?? null;
}

export async function getOrderSlugs(orderId: string): Promise<string[]> {
  const rows = await db
    .select({ slug: orderItems.productSlug })
    .from(orderItems)
    .where(eq(orderItems.orderId, orderId));
  return rows.map((r) => r.slug);
}

/** Looks up the order for a Checkout Session id, only if it belongs to `userId`. Read-only. */
export async function getOrderBySessionForUser(sessionId: string, userId: string) {
  const [order] = await db
    .select({ id: orders.id, status: orders.status })
    .from(orders)
    .where(and(eq(orders.stripeCheckoutSessionId, sessionId), eq(orders.userId, userId)))
    .limit(1);
  return order ?? null;
}
