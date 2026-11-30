// Returns stock held by pending orders whose Checkout Session expired over an
// hour ago and whose `checkout.session.expired` webhook never arrived. Safe to
// run any time: `npm run orders:sweep`.
//
// It never confirms a payment. A stale pending order whose session Stripe
// reports as completed means a missed `checkout.session.completed` webhook:
// resend that event from the Stripe Dashboard (or `stripe events resend <id>`)
// and the webhook will settle the order.
//
// Unlike the seed, this reuses the app's order logic, so it loads the full app
// env (including STRIPE_SECRET_KEY) before importing it.
import { config } from "dotenv";

config({ path: [".env.local", ".env"], quiet: true });

async function main() {
  const { closeCheckout, getStalePendingOrders } = await import("@/lib/orders");
  const stale = await getStalePendingOrders();
  console.log(`${stale.length} stale pending ${stale.length === 1 ? "order" : "orders"}`);

  let failures = 0;
  for (const order of stale) {
    try {
      const change = await closeCheckout(order);
      console.log(
        change.stockChanged
          ? `${order.id} → expired (stock returned)`
          : `${order.id} → left pending: session ${order.stripeCheckoutSessionId} isn't expired; resend its checkout.session.completed event`,
      );
    } catch (error) {
      failures++;
      console.error(`${order.id} failed`, error);
    }
  }
  // The storefront's catalog cache (cacheLife "hours") picks up restocked
  // quantities on its next revalidation; checkout itself always reads live stock.
  if (failures > 0) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
