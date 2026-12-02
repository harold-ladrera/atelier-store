"use client";

import { useOptimistic, useState, useTransition } from "react";
import { toggleWishlist, type WishlistActionState } from "@/app/wishlist/actions";
import { HeartIcon } from "./icons";

type Props = {
  slug: string;
  name: string;
  /** Server truth; updates when the action refreshes the page. */
  saved: boolean;
  /** "icon": the heart on product cards. "block": the full-width product-page button. */
  variant: "icon" | "block";
  className?: string;
};

/**
 * Save/remove toggle. Fills immediately (optimistic); the server action
 * verifies the session, writes, and refreshes the page with the real state.
 * Signed-out shoppers are sent to sign-in and the piece is saved on return.
 */
export function WishlistButton({ slug, name, saved, variant, className }: Props) {
  const [shown, setShown] = useOptimistic(saved);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ text: string; error: boolean }>();

  function submit(formData: FormData) {
    if (pending) return;
    const next = !shown;
    formData.set("intent", next ? "add" : "remove");
    formData.set("returnTo", window.location.pathname + window.location.search);

    startTransition(async () => {
      setShown(next);
      const prev: WishlistActionState = { status: "idle", saved: !next, message: "" };
      const result = await toggleWishlist(prev, formData);
      setMessage(result.message ? { text: result.message, error: result.status === "error" } : undefined);
    });
  }

  const label = shown ? `Remove ${name} from wishlist` : `Save ${name} to wishlist`;

  if (variant === "icon") {
    return (
      <form action={submit} className={className}>
        <input type="hidden" name="slug" value={slug} />
        <button type="submit" className="btn-icon" aria-label={label} aria-pressed={shown} aria-busy={pending || undefined}>
          <HeartIcon width={18} height={18} fill={shown ? "currentColor" : "none"} />
        </button>
        <p role="status" className="sr-only">
          {message?.text}
        </p>
      </form>
    );
  }

  return (
    <form action={submit} className={`stack gap-2 ${className ?? ""}`}>
      <input type="hidden" name="slug" value={slug} />
      <button
        type="submit"
        className="btn btn-secondary btn-block"
        aria-pressed={shown}
        aria-busy={pending || undefined}
      >
        <HeartIcon width={16} height={16} fill={shown ? "currentColor" : "none"} />
        {shown ? "Saved to wishlist" : "Save to wishlist"}
      </button>
      <p role="status" className={`min-h-5 text-sm ${message?.error ? "text-sale" : "text-ink-muted"}`}>
        {message?.text}
      </p>
    </form>
  );
}
