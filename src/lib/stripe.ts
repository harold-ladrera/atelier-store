// Server-side Stripe client. Never import this from client components: it
// holds the secret key.
import Stripe from "stripe";
import { env } from "@/lib/env";

export type { Stripe };

/** Tags our Checkout Sessions in the Stripe Dashboard. */
export const CHECKOUT_INTEGRATION_ID = "atelier-bag-checkout-qmrtzkvb";

let client: Stripe | undefined;

export const isStripeConfigured = () => Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET);

/** The shared client. Throws if `STRIPE_SECRET_KEY` isn't set. */
export function getStripe(): Stripe {
  if (!env.STRIPE_SECRET_KEY) throw new Error("STRIPE_SECRET_KEY is not set");
  client ??= new Stripe(env.STRIPE_SECRET_KEY, {
    apiVersion: "2026-11-18.endive",
    maxNetworkRetries: 2,
    appInfo: { name: "atelier-store" },
  });
  return client;
}
