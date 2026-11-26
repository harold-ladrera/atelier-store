import Image from "next/image";
import Link from "next/link";
import { formatPrice, type Product } from "@/lib/catalog";
import { HeartIcon } from "./icons";

export function ProductCard({
  product,
  sizes = "(min-width: 80rem) 25vw, (min-width: 48rem) 33vw, 50vw",
}: {
  product: Product;
  sizes?: string;
}) {
  const onSale = product.compareAtPrice !== undefined;

  return (
    <article className="group relative stack gap-3">
      <div className="media-product">
        <Image src={product.image} alt="" fill sizes={sizes} />
        {product.badge && (
          <span
            className={`absolute top-3 left-3 bg-paper px-2 py-1 eyebrow ${
              product.badge === "Sale" ? "text-sale" : "text-ink"
            }`}
          >
            {product.badge}
          </span>
        )}
      </div>

      <button
        type="button"
        className="btn-icon absolute top-1 right-1 z-10"
        aria-label={`Save ${product.name} to wishlist`}
      >
        <HeartIcon width={18} height={18} />
      </button>

      <div className="stack gap-1">
        <p className="eyebrow">{product.category}</p>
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
          {onSale ? (
            <>
              <span className="text-sale">{formatPrice(product.price)}</span>
              <s className="text-ink-muted">{formatPrice(product.compareAtPrice!)}</s>
            </>
          ) : (
            <span>{formatPrice(product.price)}</span>
          )}
        </p>
        {product.colors > 1 && (
          <p className="text-2xs text-ink-muted">{product.colors} colours</p>
        )}
      </div>
    </article>
  );
}
