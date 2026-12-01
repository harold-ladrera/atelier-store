"use client";

import { useActionState, useId } from "react";
import { adjustStock, type AdjustFormState } from "./actions";

const initialState: AdjustFormState = { status: "idle", message: "" };

/**
 * Adds or removes units relative to current stock ("+12", "-2"). Relative, so
 * it never conflicts with checkouts reserving stock while the page is open.
 */
export function AdjustForm({ productId, name }: { productId: number; name: string }) {
  const [state, action, pending] = useActionState(adjustStock, initialState);
  const id = useId();

  return (
    <form action={action} noValidate aria-busy={pending || undefined} className="stack gap-1">
      <input type="hidden" name="id" value={productId} />
      <div className="flex items-center gap-2">
        <label htmlFor={id} className="sr-only">
          Add or remove stock for {name}
        </label>
        <input
          id={id}
          name="delta"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="+12 or −2"
          required
          disabled={pending}
          aria-invalid={state.status === "error" ? true : undefined}
          aria-describedby={state.message ? `${id}-message` : undefined}
          className="field w-24 tabular-nums"
        />
        <button type="submit" className="btn btn-secondary btn-sm" disabled={pending}>
          {pending ? "Saving…" : "Apply"}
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
