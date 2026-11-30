import { revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { getSession } from "@/lib/auth/session";
import { closeCheckout, getOpenOrderForUser } from "@/lib/orders";
import { PRODUCTS_TAG } from "@/lib/products";

/**
 * Stripe's cancel_url: the customer left Checkout without paying. Expire their
 * session right away so the reserved stock goes back on sale, rather than
 * waiting out the 30-minute expiry. Only the order's owner can do this, and
 * only while it's still pending. Stock is returned only once Stripe confirms
 * the session is expired; this never confirms or cancels a payment.
 */
export async function GET(request: NextRequest) {
  const session = await getSession();
  const order = session
    ? await getOpenOrderForUser(request.nextUrl.searchParams.get("order"), session.user.id)
    : null;

  if (order) {
    try {
      const change = await closeCheckout(order);
      if (change.stockChanged) revalidateTag(PRODUCTS_TAG, "max");
    } catch (error) {
      // The session still expires on its own, and its expired webhook returns the stock.
      console.error(`[checkout] Couldn't cancel order ${order.id}`, error);
    }
  }

  redirect("/bag?checkout=canceled");
}
