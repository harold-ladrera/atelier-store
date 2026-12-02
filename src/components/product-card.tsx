import Image from "next/image";
import Link from "next/link";
import { stockStatus } from "@/lib/catalog";
import type { Product } from "@/lib/products";
import { ProductBadge } from "./product-badge";
import { ProductPrice } from "./product-price";
import { StockIndicator } from "./stock-indicator";
import { WishlistToggle } from "./wishlist-toggle";

export function ProductCard({
  product,
  sizes = "(min-width: 80rem) 25vw, (min-width: 48rem) 33vw, 50vw",
}: {
  product: Product;
  sizes?: string;
}) {
  const { state } = stockStatus(product.stock);

  return (
    <article className="group relative stack gap-3">
      <div className="media-product">
        {/* Sold out dims the photo, as in the bag; the badge above it stays full strength. */}
        <Image
          src={product.imageUrl}
          alt=""
          fill
          sizes={sizes}
          className={state === "sold-out" ? "opacity-50" : undefined}
        />
        <ProductBadge product={product} />
      </div>

      <WishlistToggle
        slug={product.slug}
        name={product.name}
        variant="icon"
        className="absolute top-1 right-1 z-10"
      />

      <div className="stack gap-1">
        <p className="eyebrow">{product.category.name}</p>
        <h3 className="text-sm">
          {/* Stretched link: the whole card is clickable, button stays separate. */}
          <Link
            href={`/products/${product.slug}`}
            className="after:absolute after:inset-0 group-hover:underline group-hover:underline-offset-4"
          >
            {product.name}
          </Link>
        </h3>
        <p className="price flex gap-2">
          <ProductPrice product={product} />
        </p>
        {product.colors > 1 && (
          <p className="text-2xs text-ink-muted">{product.colors} colours</p>
        )}
        {/* Low stock only: "In stock" on every card is noise, and sold out is the badge. */}
        {state === "low-stock" && <StockIndicator stock={product.stock} className="text-2xs" />}
      </div>
    </article>
  );
}
