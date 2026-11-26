import { formatPrice } from "@/lib/catalog";
import type { Product } from "@/lib/products";

/** Current price, plus the struck-through original when on sale. Renders
 * inline spans so callers own the wrapper's size and layout. */
export function ProductPrice({ product }: { product: Pick<Product, "priceCents" | "compareAtPriceCents"> }) {
  if (product.compareAtPriceCents === null) {
    return <span>{formatPrice(product.priceCents)}</span>;
  }

  return (
    <>
      <span className="text-sale">
        <span className="sr-only">Sale price </span>
        {formatPrice(product.priceCents)}
      </span>
      <s className="text-ink-muted">
        <span className="sr-only">Original price </span>
        {formatPrice(product.compareAtPriceCents)}
      </s>
    </>
  );
}
