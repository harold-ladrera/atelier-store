import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ArrowRightIcon, BagIcon } from "@/components/icons";
import { ProductCard } from "@/components/product-card";
import { ProductPrice } from "@/components/product-price";
import { SectionHeading } from "@/components/section-heading";
import { StockIndicator } from "@/components/stock-indicator";
import { getSessionCookie } from "better-auth/cookies";
import { headers } from "next/headers";
import { getCart, type Cart, type CartLine } from "@/lib/cart";
import { formatPrice, stockStatus } from "@/lib/catalog";
import { getNewArrivals } from "@/lib/products";
import { BagLineControls } from "./bag-line-controls";
import { CheckoutButton } from "./checkout-button";

export const metadata: Metadata = {
  title: "Bag — Atelier",
  robots: { index: false },
};

const columns = "grid gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)] lg:gap-12 xl:gap-20";

// The heading is static; the lines read the bag cookie, so they stream in.
export default function BagPage({ searchParams }: PageProps<"/bag">) {
  return (
    <>
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Bag" }]} />
      <section aria-labelledby="bag-title" className="container-page stack gap-8 pb-section">
        <h1 id="bag-title" className="text-h1">
          Your bag
        </h1>
        <Suspense fallback={<BagSkeleton />}>
          <BagContents searchParams={searchParams} />
        </Suspense>
      </section>
    </>
  );
}

async function BagContents({ searchParams }: Pick<PageProps<"/bag">, "searchParams">) {
  const [cart, requestHeaders, { checkout }] = await Promise.all([getCart(), headers(), searchParams]);
  // Optimistic, like src/proxy.ts: only picks the button. startCheckout verifies the session itself.
  const signedIn = Boolean(getSessionCookie(requestHeaders));
  const notice = <CheckoutNotice reason={checkout} />;

  if (cart.lines.length === 0) {
    return (
      <div className="stack gap-8">
        {notice}
        <EmptyBag />
      </div>
    );
  }

  return (
    <div className="stack gap-8">
      {notice}
      {/* While checkout reserves stock, the lines lock so the bag can't change under it. */}
      <div className={`group ${columns}`}>
        <ul
          aria-label="Items in your bag"
          className="border-b border-line transition-opacity group-has-[[data-checkout=pending]]:pointer-events-none group-has-[[data-checkout=pending]]:opacity-50"
        >
          {cart.lines.map((line) => (
            <BagLine key={line.product.slug} line={line} />
          ))}
        </ul>
        <OrderSummary cart={cart} signedIn={signedIn} />
      </div>
    </div>
  );
}

/** Shown after returning from Stripe without a completed payment. */
function CheckoutNotice({ reason }: { reason: string | string[] | undefined }) {
  if (reason === "canceled") {
    return (
      <div role="status" className="stack gap-1 bg-surface px-4 py-3 text-sm sm:px-5 sm:py-4">
        <p className="font-medium">Checkout cancelled</p>
        <p className="text-ink-muted">
          You haven&apos;t been charged, and your pieces are back in your bag whenever you&apos;re ready.
        </p>
      </div>
    );
  }
  if (reason === "unconfirmed") {
    return (
      <div role="status" className="stack gap-1 bg-surface px-4 py-3 text-sm sm:px-5 sm:py-4">
        <p className="font-medium">We couldn&apos;t find that checkout</p>
        <p className="text-ink-muted">
          If you completed payment, your order will appear in{" "}
          <Link href="/account/orders" className="link">
            your orders
          </Link>{" "}
          shortly and you&apos;ll receive a confirmation email.
        </p>
      </div>
    );
  }
  return null;
}

function BagLine({ line }: { line: CartLine }) {
  const { product, quantity, maxQuantity, lineTotalCents, issue } = line;
  const soldOut = issue === "sold-out";
  const href = `/products/${product.slug}`;

  return (
    // Dims while its controls have a request in flight.
    <li className="grid grid-cols-[6rem_minmax(0,1fr)] gap-4 divider py-6 transition-opacity has-[[aria-busy=true]]:opacity-50 sm:grid-cols-[8rem_minmax(0,1fr)] sm:gap-6">
      <Link href={href} tabIndex={-1} aria-hidden="true" className={`media-product ${soldOut ? "opacity-50" : ""}`}>
        <Image src={product.imageUrl} alt="" fill sizes="8rem" />
      </Link>

      <div className="stack justify-between gap-4">
        <div className="flex flex-wrap justify-between gap-x-6 gap-y-2">
          <div className="stack gap-1">
            <p className="eyebrow">{product.category.name}</p>
            <h2 className="text-sm">
              <Link href={href} className="link-reveal">
                {product.name}
              </Link>
            </h2>
            <p className="price flex gap-2">
              <ProductPrice product={product} />
            </p>
          </div>
          <p className="price text-right">
            {soldOut ? (
              <span className="text-ink-muted">Unavailable</span>
            ) : (
              <>
                <span className="sr-only">Line total </span>
                {formatPrice(lineTotalCents)}
                {quantity > 1 && (
                  <span className="block text-2xs text-ink-muted">
                    {quantity} × {formatPrice(product.priceCents)}
                  </span>
                )}
              </>
            )}
          </p>
        </div>

        <LineStockNote line={line} />

        <BagLineControls
          slug={product.slug}
          name={product.name}
          quantity={quantity}
          maxQuantity={maxQuantity}
          soldOut={soldOut}
        />
      </div>
    </li>
  );
}

/** One stock message per line, most urgent first. */
function LineStockNote({ line }: { line: CartLine }) {
  const { product, quantity, maxQuantity, issue } = line;

  if (issue === "sold-out") {
    return (
      <div className="stack gap-1">
        <StockIndicator stock={0} />
        <p className="text-sm text-ink-muted">This piece has sold out and isn&apos;t included in your subtotal.</p>
      </div>
    );
  }
  if (issue === "reduced") {
    return (
      <p className="text-sm text-sale">
        Only {maxQuantity} available — we&apos;ve reduced your quantity to {quantity}.
      </p>
    );
  }
  if (stockStatus(product.stock).state === "low-stock") return <StockIndicator stock={product.stock} />;
  if (quantity >= maxQuantity) return <p className="text-sm text-ink-muted">Maximum available in your bag.</p>;
  return null;
}

function OrderSummary({ cart, signedIn }: { cart: Cart; signedIn: boolean }) {
  const unavailable = cart.lines.filter((l) => l.issue === "sold-out").length;

  return (
    <aside
      aria-labelledby="summary-title"
      className="stack gap-6 self-start divider pt-6 lg:sticky lg:top-[calc(var(--header-h)+2rem)]"
    >
      <h2 id="summary-title" className="label">
        Order summary
      </h2>
      <dl className="stack gap-3 text-sm">
        <div className="flex justify-between gap-4">
          <dt>
            Subtotal ({cart.itemCount} {cart.itemCount === 1 ? "item" : "items"})
          </dt>
          <dd className="price">{formatPrice(cart.subtotalCents)}</dd>
        </div>
        <div className="flex justify-between gap-4 text-ink-muted">
          <dt>Delivery</dt>
          <dd>Complimentary</dd>
        </div>
        <div className="flex justify-between gap-4 divider pt-3 font-medium">
          <dt>Total</dt>
          <dd className="price">{formatPrice(cart.subtotalCents)}</dd>
        </div>
      </dl>
      {unavailable > 0 && (
        <p className="text-sm text-sale">
          {unavailable === 1 ? "1 piece is" : `${unavailable} pieces are`} sold out and not included in your
          subtotal.
        </p>
      )}
      <div className="stack gap-3">
        {!signedIn ? (
          <Link href="/sign-in?next=/bag" className="btn btn-primary btn-block">
            Sign in to check out
          </Link>
        ) : unavailable > 0 ? (
          <>
            <CheckoutButton disabled />
            <p className="text-2xs text-ink-muted">Remove sold-out pieces to check out.</p>
          </>
        ) : (
          <CheckoutButton />
        )}
        <Link href="/collections/new" className="btn btn-ghost self-center">
          Continue shopping
        </Link>
      </div>
      <p className="text-2xs text-ink-muted">
        You&apos;ll enter your delivery address and pay securely with Stripe. Prices are confirmed at checkout, and
        your pieces are held for 30 minutes while you pay.
      </p>
    </aside>
  );
}

async function EmptyBag() {
  const suggestions = await getNewArrivals(4);

  return (
    <div className="stack gap-section">
      <div className="stack items-center gap-6 divider py-12 text-center lg:py-16">
        <BagIcon width={32} height={32} aria-hidden="true" className="text-ink-muted" />
        <div className="stack gap-2">
          <h2 className="text-h3">Your bag is empty</h2>
          <p className="max-w-sm text-ink-muted">
            Pieces you add will be kept here for 30 days, with prices and availability kept up to date.
          </p>
        </div>
        <Link href="/collections/new" className="btn btn-primary">
          Shop New In
          <ArrowRightIcon />
        </Link>
      </div>

      {suggestions.length > 0 && (
        <section aria-labelledby="suggestions-title" className="stack gap-8">
          <SectionHeading id="suggestions-title" kicker="Just in" title="New arrivals" href="/collections/new" />
          <ul className="grid grid-cols-2 gap-x-2 gap-y-10 md:gap-x-4 lg:grid-cols-4">
            {suggestions.map((p) => (
              <li key={p.slug}>
                <ProductCard product={p} sizes="(min-width: 64rem) 25vw, 50vw" />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function BagSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading bag" className={columns}>
      <div className="stack border-b border-line">
        {[0, 1].map((i) => (
          <div
            key={i}
            className="grid grid-cols-[6rem_minmax(0,1fr)] gap-4 divider py-6 sm:grid-cols-[8rem_minmax(0,1fr)] sm:gap-6"
          >
            <div className="media-product animate-pulse" />
            <div className="stack gap-2">
              <div className="h-3 w-20 bg-surface" />
              <div className="h-4 w-40 bg-surface" />
              <div className="h-4 w-16 bg-surface" />
              <div className="mt-auto h-11 w-32 bg-surface" />
            </div>
          </div>
        ))}
      </div>
      <div className="stack gap-4 divider pt-6">
        <div className="h-3 w-28 bg-surface" />
        <div className="h-4 w-full bg-surface" />
        <div className="h-12 w-full bg-surface" />
      </div>
    </div>
  );
}
