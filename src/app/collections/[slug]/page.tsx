import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ProductCard } from "@/components/product-card";
import {
  getCategories,
  getCategory,
  getProductsByCategory,
  type Category,
} from "@/lib/products";

export async function generateStaticParams() {
  return (await getCategories()).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/collections/[slug]">): Promise<Metadata> {
  const category = await getCategory((await params).slug);
  if (!category) return {};

  return {
    title: `${category.name} — Atelier`,
    description: `Shop ${category.name.toLowerCase()} at Atelier: pieces made in small runs by the workshops we have worked beside for years.`,
  };
}

// Not async: `params` is awaited inside the Suspense boundary so the route
// keeps a static App Shell for slugs outside generateStaticParams.
export default function CollectionPage({ params }: PageProps<"/collections/[slug]">) {
  return (
    <Suspense fallback={<CollectionSkeleton />}>
      {params.then(({ slug }) => (
        <CollectionView slug={slug} />
      ))}
    </Suspense>
  );
}

async function CollectionView({ slug }: { slug: string }) {
  const [category, products, allCategories] = await Promise.all([
    getCategory(slug),
    getProductsByCategory(slug),
    getCategories(),
  ]);
  if (!category) notFound();

  return (
    <>
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: category.name }]} />

      <section aria-labelledby="collection-title" className="container-page stack gap-8 pb-section">
        <header className="stack max-w-xl gap-3">
          <p className="eyebrow">Collection</p>
          <h1 id="collection-title" className="text-h1">
            {category.name}
          </h1>
        </header>

        <CategoryNav categories={allCategories} current={category.slug} />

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
            <h2 className="text-h2">Nothing here just yet</h2>
            <p className="max-w-sm text-ink-muted">
              New {category.name.toLowerCase()} is on its way from the workshops. In the
              meantime, see what has just arrived.
            </p>
            <Link href="/collections/new" className="btn btn-primary mt-2">
              Shop new arrivals
            </Link>
          </div>
        )}
      </section>
    </>
  );
}

const navLink = "label link-reveal text-ink-muted hover:text-ink aria-[current=page]:text-ink";

/* Sibling collections; scrolls sideways on phones rather than wrapping into a block. */
function CategoryNav({ categories, current }: { categories: Category[]; current: string }) {
  return (
    <nav aria-label="Collections" className="-mx-(--gutter) overflow-x-auto md:mx-0">
      <ul className="flex gap-6 px-(--gutter) md:flex-wrap md:gap-x-7 md:gap-y-3 md:px-0">
        <li className="shrink-0">
          <Link href="/collections/new" className={navLink}>
            New In
          </Link>
        </li>
        {categories.map((c) => (
          <li key={c.slug} className="shrink-0">
            <Link
              href={`/collections/${c.slug}`}
              aria-current={c.slug === current ? "page" : undefined}
              className={navLink}
            >
              {c.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/* Mirrors the CollectionView layout so the stream-in doesn't shift the page. */
function CollectionSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading collection">
      <div className="container-page py-4 lg:py-6">
        <div className="h-4 w-32 bg-surface" />
      </div>
      <div className="container-page stack gap-8 pb-section">
        <div className="stack gap-3">
          <div className="h-3 w-20 bg-surface" />
          <div className="h-10 w-48 bg-surface" />
        </div>
        <div className="h-4 w-full max-w-2xl bg-surface" />
        <div className="divider pt-4">
          <div className="h-3 w-16 bg-surface" />
        </div>
        <ul className="grid-products">
          {Array.from({ length: 4 }, (_, i) => (
            <li key={i} className="stack gap-3">
              <div className="media-product animate-pulse" />
              <div className="h-3 w-16 bg-surface" />
              <div className="h-4 w-3/4 bg-surface" />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
