import { formatPrice, type Product } from "@/lib/catalog";

/** Current price, plus the struck-through original when on sale. Renders
 * inline spans so callers own the wrapper's size and layout. */
export function ProductPrice({ product }: { product: Pick<Product, "price" | "compareAtPrice"> }) {
  if (product.compareAtPrice === undefined) {
    return <span>{formatPrice(product.price)}</span>;
  }

  return (
    <>
      <span className="text-sale">
        <span className="sr-only">Sale price </span>
        {formatPrice(product.price)}
      </span>
      <s className="text-ink-muted">
        <span className="sr-only">Original price </span>
        {formatPrice(product.compareAtPrice)}
      </s>
    </>
  );
}
