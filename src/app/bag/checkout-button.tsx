"use client";

import { useActionState } from "react";
import { startCheckout, type CheckoutState } from "@/app/checkout/actions";
import { SpinnerIcon } from "@/components/icons";

const initial: CheckoutState = { message: "" };

/**
 * Posts an empty form: the server reads the bag cookie and prices it from the
 * database, then redirects to Stripe. Works before hydration as a plain form.
 */
export function CheckoutButton({ disabled }: { disabled?: boolean }) {
  const [state, action, pending] = useActionState(startCheckout, initial);

  return (
    <form action={action} className="stack gap-2">
      <button type="submit" className="btn btn-primary btn-block" disabled={disabled || pending}>
        {pending && <SpinnerIcon className="animate-spin" />}
        {pending ? "Going to checkout…" : "Checkout"}
      </button>
      <p role="status" className={state.message && !pending ? "text-sm text-sale" : "sr-only"}>
        {pending ? "Reserving your pieces…" : state.message}
      </p>
    </form>
  );
}
