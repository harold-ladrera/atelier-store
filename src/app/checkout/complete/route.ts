import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { getSession } from "@/lib/auth/session";
import { readCart, writeCart } from "@/lib/cart";
import { getOrderBySessionForUser, getOrderSlugs } from "@/lib/orders";

const sessionIdPattern = /^cs_(test|live)_[A-Za-z0-9]+$/;

/**
 * Stripe's success_url. Reaching it proves nothing — anyone can type the URL —
 * so it never changes payment or order state. It only finds the signed-in
 * customer's order for this session and sends them to it; the order page shows
 * "confirming" until the webhook's `checkout.session.completed` marks it paid.
 */
export async function GET(request: NextRequest) {
  const sessionId = request.nextUrl.searchParams.get("session_id") ?? "";
  const session = await getSession();
  if (!session) {
    const back = `/checkout/complete?session_id=${encodeURIComponent(sessionId)}`;
    redirect(`/sign-in?next=${encodeURIComponent(back)}`);
  }
  // No order to show: back to the bag, which explains and points to Orders.
  if (!sessionIdPattern.test(sessionId)) redirect(UNCONFIRMED);
  const order = await getOrderBySessionForUser(sessionId, session.user.id);
  if (!order) redirect(UNCONFIRMED);

  // Tidy the bag: the pieces in this order are reserved for it, so they leave
  // the bag; anything added since stays. This is the customer's own cookie and
  // has no bearing on payment — if the payment later fails, the order page says so.
  if (order.status !== "expired" && order.status !== "failed") {
    const bought = new Set(await getOrderSlugs(order.id));
    const cart = await readCart();
    await writeCart(cart.filter((l) => !bought.has(l.slug)));
  }

  redirect(`/account/orders/${order.id}`);
}

const UNCONFIRMED = "/bag?checkout=unconfirmed";
