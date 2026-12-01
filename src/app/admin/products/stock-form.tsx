"use client";

import { useActionState, useId } from "react";
import { updateStock, type StockFormState } from "./actions";

const initialState: StockFormState = { status: "idle", message: "" };

/**
 * Sets a product's stock (its availability: 0 is sold out). Sends the figure
 * this page showed as `expected`; the server only applies the change if stock
 * is still that, so it can't overwrite a reservation made in the meantime.
 */
export function StockForm({ productId, name, stock }: { productId: number; name: string; stock: number }) {
  const [state, action, pending] = useActionState(updateStock, initialState);
  const id = useId();

  return (
    <form action={action} noValidate aria-busy={pending || undefined} className="stack gap-1">
      <input type="hidden" name="id" value={productId} />
      <input type="hidden" name="expected" value={stock} />
      <div className="flex items-center gap-2">
        <label htmlFor={id} className="sr-only">
          Stock for {name}
        </label>
        {/* Keyed on the live figure: when stock changes underneath (a checkout,
            an adjustment), the field re-mounts showing it, so a later Save
            can't quietly write back the old number. */}
        <input
          key={stock}
          id={id}
          name="stock"
          type="number"
          inputMode="numeric"
          min={0}
          defaultValue={stock}
          required
          disabled={pending}
          aria-invalid={state.status === "error" ? true : undefined}
          aria-describedby={state.message ? `${id}-message` : undefined}
          className="field w-24 tabular-nums"
        />
        <button type="submit" className="btn btn-secondary btn-sm" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </button>
      </div>
      <p
        id={`${id}-message`}
        aria-live="polite"
        className={`max-w-56 text-2xs ${state.status === "error" ? "text-sale" : "text-ink-muted"}`}
      >
        {state.message}
      </p>
    </form>
  );
}
