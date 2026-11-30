"use client";

import { useActionState } from "react";
import { startCheckout, type CheckoutState } from "@/app/checkout/actions";
import { SpinnerIcon } from "@/components/icons";

const initial: CheckoutState = { message: "" };

/**
 * Posts an empty form: the server reads the bag cookie and prices it from the
 * database, then redirects to Stripe. Works before hydration as a plain form.
 * While pending the form carries data-checkout="pending", which the bag page
 * uses to lock its lines so the bag can't change under the reservation.
 */
export function CheckoutButton({ disabled }: { disabled?: boolean }) {
  const [state, action, pending] = useActionState(startCheckout, initial);

  return (
    <form action={action} data-checkout={pending ? "pending" : undefined} className="stack gap-3">
      {state.message && !pending && (
        <p role="alert" className="border border-sale px-4 py-3 text-sm text-sale">
          {state.message}
        </p>
      )}
      <button type="submit" className="btn btn-primary btn-block" disabled={disabled || pending}>
        {pending && <SpinnerIcon className="animate-spin" />}
        {pending ? "Reserving your pieces…" : "Checkout"}
      </button>
      <p role="status" className={pending ? "text-center text-2xs text-ink-muted" : "sr-only"}>
        {pending ? "Holding your pieces, then taking you to secure payment." : ""}
      </p>
    </form>
  );
}
