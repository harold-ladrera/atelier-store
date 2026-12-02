"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getSession, safeNext } from "@/lib/auth/session";
import { slugSchema } from "@/lib/cart";
import { addToWishlist, removeFromWishlist, setPendingWishlist, takePendingWishlist } from "@/lib/wishlist";

// Forms send a slug and an explicit intent, so a repeated or early click (before
// the saved state streams in) can't flip the result. Both writes are idempotent.

export type WishlistActionState = { status: "idle" | "ok" | "error"; saved: boolean; message: string };

const toggleSchema = z.object({
  slug: slugSchema,
  intent: z.enum(["add", "remove"]),
  returnTo: z.string().max(2000).optional(),
});

export async function toggleWishlist(prev: WishlistActionState, formData: FormData): Promise<WishlistActionState> {
  const parsed = toggleSchema.safeParse({
    slug: formData.get("slug"),
    intent: formData.get("intent"),
    returnTo: formData.get("returnTo") ?? undefined,
  });
  if (!parsed.success) return { ...prev, status: "error", message: "Something went wrong. Please try again." };
  const { slug, intent, returnTo } = parsed.data;

  // The real check: the button's signed-in hint is never trusted.
  const session = await getSession();
  if (!session) {
    if (intent === "add") await setPendingWishlist(slug);
    redirect(`/sign-in?next=${encodeURIComponent(safeNext(returnTo, "/"))}`);
  }

  if (intent === "add") {
    const found = await addToWishlist(session.user.id, slug);
    if (!found) return { status: "error", saved: false, message: "This piece is no longer available." };
  } else {
    await removeFromWishlist(session.user.id, slug);
  }

  // Wishlist reads aren't cached; re-render the page so lists (e.g. /account/wishlist) update.
  refresh();
  const saved = intent === "add";
  return { status: "ok", saved, message: saved ? "Saved to your wishlist." : "Removed from your wishlist." };
}

/**
 * Called by the sign-in/sign-up form after a successful auth request: saves the
 * piece a signed-out shopper tried to save. No-op without a pending piece.
 */
export async function claimPendingWishlist(): Promise<void> {
  const slug = await takePendingWishlist();
  if (!slug) return;
  const session = await getSession();
  if (!session) return;
  await addToWishlist(session.user.id, slug);
}
