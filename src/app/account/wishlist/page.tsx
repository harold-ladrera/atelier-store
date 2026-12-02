import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRightIcon } from "@/components/icons";
import { ProductCard } from "@/components/product-card";
import { requireUser } from "@/lib/auth/session";
import { getProductsBySlugs } from "@/lib/products";
import { getWishlistForUser } from "@/lib/wishlist";
import { AccountSkeleton } from "../account-skeleton";

export const metadata: Metadata = {
  title: "Wishlist — Atelier",
  robots: { index: false },
};

export default function WishlistPage() {
  return (
    <div className="stack gap-10">
      <header className="stack gap-2">
        <h2 className="text-h2">Wishlist</h2>
        <p className="text-ink-muted">Pieces you&apos;ve saved, with prices and availability kept up to date.</p>
      </header>
      <Suspense fallback={<AccountSkeleton heading={false} />}>
        <SavedPieces />
      </Suspense>
    </div>
  );
}

async function SavedPieces() {
  const { user } = await requireUser("/account/wishlist");
  // Saved order (newest first); the view-model comes from the cached catalog.
  const products = await getProductsBySlugs(await getWishlistForUser(user.id));

  if (products.length === 0) {
    return (
      <div className="stack items-start gap-6 divider pt-6">
        <p className="text-ink-muted">
          Nothing saved yet. Tap the heart on any piece to keep it here.
        </p>
        <Link href="/collections/new" className="btn btn-ghost">
          Shop New In
          <ArrowRightIcon />
        </Link>
      </div>
    );
  }

  return (
    <div className="stack gap-6">
      <p className="divider pt-4 eyebrow">
        {products.length} {products.length === 1 ? "piece" : "pieces"}
      </p>
      {/* Card titles are h3s under this page's h2. The heart on each card removes it. */}
      <ul aria-label="Saved pieces" className="grid grid-cols-2 gap-x-2 gap-y-10 md:gap-x-4 xl:grid-cols-3">
        {products.map((p) => (
          <li key={p.slug}>
            <ProductCard product={p} sizes="(min-width: 80rem) 25vw, (min-width: 64rem) 33vw, 50vw" />
          </li>
        ))}
      </ul>
    </div>
  );
}
