"use client";

import { useActionState } from "react";
import { removeFromBag, updateQuantity, type BagActionState } from "./actions";

const initial: BagActionState = { status: "idle", message: "" };

/**
 * Quantity stepper and remove for one bag line. Each button submits only the
 * slug and the requested quantity; the server checks it against live stock.
 * Plain forms, so they also work before hydration. While a request is in
 * flight the wrapper sets aria-busy, which the line uses to dim itself.
 */
export function BagLineControls({
  slug,
  name,
  quantity,
  maxQuantity,
  soldOut,
}: {
  slug: string;
  name: string;
  quantity: number;
  maxQuantity: number;
  soldOut: boolean;
}) {
  const [updateState, update, updating] = useActionState(updateQuantity, initial);
  const [removeState, remove, removing] = useActionState(removeFromBag, initial);
  const busy = updating || removing;
  const message = removeState.message || updateState.message;

  return (
    <div className="stack gap-2" aria-busy={busy}>
      <div className="cluster gap-x-6 gap-y-3">
        {!soldOut && (
          <form action={update} className="flex items-center border border-line">
            <input type="hidden" name="slug" value={slug} />
            <button
              type="submit"
              name="quantity"
              value={quantity - 1}
              className="btn-icon disabled:opacity-30"
              disabled={busy}
              aria-label={quantity <= 1 ? `Remove ${name}` : `Decrease quantity of ${name}`}
            >
              <span aria-hidden="true">−</span>
            </button>
            <output
              aria-live="polite"
              aria-label={`Quantity of ${name}`}
              className="w-8 text-center text-sm tabular-nums"
            >
              {quantity}
            </output>
            <button
              type="submit"
              name="quantity"
              value={quantity + 1}
              className="btn-icon disabled:opacity-30"
              disabled={busy || quantity >= maxQuantity}
              aria-label={
                quantity >= maxQuantity
                  ? `Increase quantity of ${name} (maximum available)`
                  : `Increase quantity of ${name}`
              }
            >
              <span aria-hidden="true">+</span>
            </button>
          </form>
        )}
        <form action={remove}>
          <input type="hidden" name="slug" value={slug} />
          <button type="submit" className="btn btn-ghost" disabled={busy} aria-label={`Remove ${name} from bag`}>
            Remove
          </button>
        </form>
      </div>
      <p role="status" className={message && !busy ? "text-sm text-sale" : "sr-only"}>
        {busy ? "Updating your bag…" : message}
      </p>
    </div>
  );
}
