import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { HeartIcon } from "@/components/icons";
import { ProductBadge } from "@/components/product-badge";
import { ProductCard } from "@/components/product-card";
import { ProductPrice } from "@/components/product-price";
import { SectionHeading } from "@/components/section-heading";
import { StockIndicator } from "@/components/stock-indicator";
import { getProduct, getRelatedProducts, products, type Product } from "@/lib/catalog";

export function generateStaticParams() {
  return Object.keys(products).map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/products/[slug]">): Promise<Metadata> {
  const product = getProduct((await params).slug);
  if (!product) return {};

  return {
    title: `${product.name} — Atelier`,
    description: product.description,
    openGraph: { images: [{ url: product.image, width: 1200, height: 1500 }] },
  };
}

// Not async: `params` is awaited inside the Suspense boundary so the route
// keeps a static App Shell for slugs outside generateStaticParams.
export default function ProductPage({ params }: PageProps<"/products/[slug]">) {
  return (
    <Suspense fallback={<ProductSkeleton />}>
      {params.then(({ slug }) => (
        <ProductView slug={slug} />
      ))}
    </Suspense>
  );
}

const categoryHref = (category: string) =>
  `/collections/${category.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

function ProductView({ slug }: { slug: string }) {
  const product = getProduct(slug);
  if (!product) notFound();

  return (
    <>
      <Breadcrumbs product={product} />
      <ProductHero product={product} />
      <RelatedProducts slug={product.slug} />
    </>
  );
}

function Breadcrumbs({ product }: { product: Product }) {
  return (
    <nav aria-label="Breadcrumb" className="container-page py-4 lg:py-6">
      <ol className="cluster gap-2 eyebrow">
        <li className="cluster gap-2">
          <Link href="/" className="link-reveal">
            Home
          </Link>
          <span aria-hidden="true">/</span>
        </li>
        <li className="cluster gap-2">
          <Link href={categoryHref(product.category)} className="link-reveal">
            {product.category}
          </Link>
          <span aria-hidden="true">/</span>
        </li>
        <li aria-current="page" className="text-ink">
          {product.name}
        </li>
      </ol>
    </nav>
  );
}

/* Large image well beside a sticky buy panel; stacks on small screens. */
function ProductHero({ product }: { product: Product }) {
  const soldOut = product.stock <= 0;

  return (
    <section
      aria-labelledby="product-title"
      className="container-page grid gap-8 pb-section lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12 xl:gap-20"
    >
      {/* Edge-to-edge on phones, inside the gutter from tablet up. */}
      <div className="-mx-(--gutter) md:mx-0">
        <div className="media-product">
          <Image
            src={product.image}
            alt={product.name}
            fill
            preload
            sizes="(min-width: 64rem) 60vw, 100vw"
          />
          <ProductBadge product={product} />
        </div>
      </div>

      <div className="stack gap-8 lg:sticky lg:top-[calc(var(--header-h)+2rem)] lg:self-start lg:pt-6">
        <div className="stack gap-3">
          <Link href={categoryHref(product.category)} className="eyebrow link-reveal self-start">
            {product.category}
          </Link>
          <h1 id="product-title" className="text-h1">
            {product.name}
          </h1>
          <p className="flex gap-3 text-lg tabular-nums">
            <ProductPrice product={product} />
          </p>
          {product.colors > 1 && (
            <p className="text-sm text-ink-muted">Available in {product.colors} colours</p>
          )}
        </div>

        <p className="max-w-md text-ink-muted">{product.description}</p>

        <div className="stack gap-4">
          <StockIndicator stock={product.stock} />
          <div className="stack gap-2">
            <button type="button" className="btn btn-primary btn-block" disabled={soldOut}>
              {soldOut ? "Sold out" : "Add to bag"}
            </button>
            <button type="button" className="btn btn-secondary btn-block">
              <HeartIcon width={16} height={16} />
              Save to wishlist
            </button>
          </div>
        </div>

        <div className="border-b border-line">
          <Disclosure title="Details" defaultOpen>
            <ul className="stack gap-1.5 text-sm text-ink-muted">
              {product.details.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </Disclosure>
          <Disclosure title="Delivery & returns">
            <p className="text-sm text-ink-muted">
              Complimentary express delivery on every order. Returns and exchanges are free
              within 30 days, collected from your door.
            </p>
          </Disclosure>
        </div>
      </div>
    </section>
  );
}

/* Native <details> keeps the accordion working without client JS, as in the header. */
function Disclosure({
  title,
  defaultOpen,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details className="group divider" open={defaultOpen}>
      <summary className="flex cursor-pointer list-none items-center justify-between py-4 label [&::-webkit-details-marker]:hidden">
        {title}
        <span aria-hidden="true" className="text-base font-normal group-open:hidden">
          +
        </span>
        <span aria-hidden="true" className="hidden text-base font-normal group-open:inline">
          −
        </span>
      </summary>
      <div className="pb-6">{children}</div>
    </details>
  );
}

function RelatedProducts({ slug }: { slug: string }) {
  const related = getRelatedProducts(slug);
  if (related.length === 0) return null;

  return (
    <section aria-labelledby="related-title" className="section divider">
      <div className="container-page stack gap-8">
        <SectionHeading
          id="related-title"
          kicker="Complete the look"
          title="You may also like"
          href="/collections/new"
        />
        <ul className="grid grid-cols-2 gap-x-2 gap-y-10 md:gap-x-4 lg:grid-cols-4">
          {related.map((p) => (
            <li key={p.slug}>
              <ProductCard product={p} sizes="(min-width: 64rem) 25vw, 50vw" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* Mirrors the ProductHero layout so the stream-in doesn't shift the page. */
function ProductSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading product">
      <div className="container-page py-4 lg:py-6">
        <div className="h-4 w-48 bg-surface" />
      </div>
      <div className="container-page grid gap-8 pb-section lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12 xl:gap-20">
        <div className="-mx-(--gutter) md:mx-0">
          <div className="media-product animate-pulse" />
        </div>
        <div className="stack gap-4 lg:pt-6">
          <div className="h-3 w-24 bg-surface" />
          <div className="h-10 w-3/4 bg-surface" />
          <div className="h-5 w-20 bg-surface" />
          <div className="mt-6 h-16 w-full max-w-md bg-surface" />
          <div className="mt-6 h-12 w-full bg-surface" />
          <div className="h-12 w-full bg-surface" />
        </div>
      </div>
    </div>
  );
}
