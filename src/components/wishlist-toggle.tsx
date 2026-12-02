import { Suspense, type ComponentProps } from "react";
import { getWishlistSlugs } from "@/lib/wishlist";
import { WishlistButton } from "./wishlist-button";

type Props = Omit<ComponentProps<typeof WishlistButton>, "saved">;

/**
 * Wishlist button with the visitor's saved state streamed in. The fallback is
 * the unsaved button, so cached and static shells stay static; an early click
 * sends an explicit "add", which is harmless if the piece was already saved.
 */
export function WishlistToggle(props: Props) {
  return (
    <Suspense fallback={<WishlistButton {...props} saved={false} />}>
      <SavedState {...props} />
    </Suspense>
  );
}

async function SavedState(props: Props) {
  const saved = (await getWishlistSlugs()).has(props.slug);
  return <WishlistButton {...props} saved={saved} />;
}
