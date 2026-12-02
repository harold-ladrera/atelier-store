import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ProductCard } from "@/components/product-card";
import { collectionIntros, type CollectionIntro } from "@/lib/catalog";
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
    description:
      collectionIntros[category.slug]?.body ??
      `Shop ${category.name.toLowerCase()} at Atelier: pieces made in small runs by the workshops we have worked beside for years.`,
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
  const intro = collectionIntros[category.slug];

  return (
    <>
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: category.name }]} />

      <section aria-labelledby="collection-title" className="container-page stack gap-8 pb-section">
        {intro ? (
          <CollectionBanner name={category.name} intro={intro} />
        ) : (
          <header className="stack max-w-xl gap-3">
            <p className="eyebrow">Collection</p>
            <h1 id="collection-title" className="text-h1">
              {category.name}
            </h1>
          </header>
        )}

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

/* Editorial banner for collections with an intro (e.g. Women, Men): portrait on
   phones so the subject keeps its height, widening as the viewport does. */
function CollectionBanner({ name, intro }: { name: string; intro: CollectionIntro }) {
  return (
    <header className="relative media-cover aspect-[4/5] bg-surface sm:aspect-[3/2] lg:aspect-[21/9]">
      <Image
        src={intro.image}
        alt={intro.alt}
        fill
        preload
        sizes="(min-width: 120rem) 1792px, 100vw"
        style={{ objectPosition: intro.focus }}
      />
      {/* Scrim keeps the overlay copy legible on any photograph. */}
      <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/65 via-black/15 to-transparent lg:bg-linear-to-r lg:from-black/60 lg:via-black/20" />
      <div className="theme-inverse absolute inset-x-0 bottom-0 bg-transparent!">
        <div className="stack max-w-xl items-start gap-3 p-6 md:p-10 lg:p-14">
          <p className="eyebrow text-ink">{intro.kicker}</p>
          <h1 id="collection-title" className="text-display">
            {name}
          </h1>
          <p className="text-ink/80">{intro.body}</p>
        </div>
      </div>
    </header>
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
