import type { Product } from "@/lib/products";

/** Corner tag over a product image well. Sold out takes precedence over
 * merchandising badges so listings and detail pages agree on availability. */
export function ProductBadge({ product }: { product: Pick<Product, "badge" | "stock"> }) {
  const label = product.stock <= 0 ? "Sold out" : product.badge;
  if (!label) return null;

  return (
    <span
      className={`absolute top-3 left-3 bg-paper px-2 py-1 eyebrow ${
        label === "Sale" ? "text-sale" : "text-ink"
      }`}
    >
      {label}
    </span>
  );
}
