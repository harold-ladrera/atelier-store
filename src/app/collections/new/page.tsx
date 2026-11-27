import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ProductCard } from "@/components/product-card";
import { getNewArrivals } from "@/lib/products";

export const metadata: Metadata = {
  title: "New arrivals — Atelier",
  description:
    "The latest pieces to land at Atelier: new-season outerwear, knitwear, bags and shoes, made in small runs.",
};

/** How many of the most recent products to show. */
const NEW_ARRIVALS_LIMIT = 24;

export default async function NewArrivalsPage() {
  const products = await getNewArrivals(NEW_ARRIVALS_LIMIT);

  return (
    <>
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "New arrivals" }]} />

      <section aria-labelledby="new-arrivals-title" className="container-page stack gap-8 pb-section">
        <header className="stack max-w-xl gap-3">
          <p className="eyebrow">Just landed</p>
          <h1 id="new-arrivals-title" className="text-h1">
            New arrivals
          </h1>
          <p className="text-ink-muted">
            The latest pieces from the atelier, newest first. Small runs, so when a piece is
            gone it may not return.
          </p>
        </header>

        {products.length > 0 ? (
          <>
            {/* Card titles are h3s; keep the outline h1 → h2 → h3. */}
            <h2 className="sr-only">Products</h2>
            <p className="divider pt-4 eyebrow">
              {products.length} {products.length === 1 ? "piece" : "pieces"}
            </p>
            <ul className="grid-products">
              {products.map((p) => (
                <li key={p.slug}>
                  <ProductCard product={p} />
                </li>
              ))}
            </ul>
          </>
        ) : (
          <div className="divider stack items-center gap-5 py-section text-center">
            <h2 className="text-h2">Nothing new just yet</h2>
            <p className="max-w-sm text-ink-muted">
              The next pieces are on their way from the workshops. In the meantime, explore
              the collections.
            </p>
            <Link href="/" className="btn btn-primary mt-2">
              Back to the shop
            </Link>
          </div>
        )}
      </section>
    </>
  );
}
