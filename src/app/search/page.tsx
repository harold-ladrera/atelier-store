import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { SearchIcon } from "@/components/icons";
import { ProductCard } from "@/components/product-card";
import {
  getCategories,
  searchProducts,
  SEARCH_QUERY_MAX,
  type Category,
} from "@/lib/products";

export const metadata: Metadata = {
  title: "Search — Atelier",
  description: "Search the Atelier catalogue: outerwear, knitwear, bags, shoes and more.",
};

// Not async: `searchParams` is read inside the Suspense boundary so the
// breadcrumbs and heading stay in the static shell.
export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <>
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Search" }]} />

      <section aria-labelledby="search-title" className="container-page stack gap-8 pb-section">
        <header className="stack max-w-xl gap-3">
          <p className="eyebrow">Find a piece</p>
          <h1 id="search-title" className="text-h1">
            Search
          </h1>
        </header>

        <Suspense fallback={<SearchSkeleton />}>
          {searchParams.then(({ q }) => (
            <SearchView query={(Array.isArray(q) ? q[0] : q)?.trim().slice(0, SEARCH_QUERY_MAX) ?? ""} />
          ))}
        </Suspense>
      </section>
    </>
  );
}

async function SearchView({ query }: { query: string }) {
  const [results, categories] = await Promise.all([searchProducts(query), getCategories()]);

  return (
    <>
      <SearchForm query={query} />

      {!query ? (
        <Suggestions categories={categories} title="Browse the collections" />
      ) : results.length > 0 ? (
        <>
          {/* Card titles are h3s; keep the outline h1 → h2 → h3. */}
          <h2 className="divider pt-4 eyebrow" aria-live="polite">
            {results.length} {results.length === 1 ? "piece" : "pieces"} for{" "}
            <span className="text-ink">&ldquo;{query}&rdquo;</span>
          </h2>
          <ul className="grid-products">
            {results.map((p) => (
              <li key={p.slug}>
                <ProductCard product={p} />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="divider stack items-center gap-5 py-section text-center">
          <h2 className="text-h2" aria-live="polite">
            No results for &ldquo;{query}&rdquo;
          </h2>
          <p className="max-w-sm text-ink-muted">
            Check the spelling or try a broader term, such as a material or the type of piece.
          </p>
          <Suggestions categories={categories} centered />
          <Link href="/collections/new" className="btn btn-primary mt-2">
            Shop new arrivals
          </Link>
        </div>
      )}
    </>
  );
}

function SearchForm({ query }: { query: string }) {
  return (
    // GET to /search?q=…: works without JS, client-side navigation with it.
    <Form action="/search" role="search" className="flex w-full max-w-2xl flex-col gap-3 sm:flex-row sm:gap-0">
      <div className="relative flex-1">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-ink-muted" />
        <label htmlFor="search-q" className="sr-only">
          Search products
        </label>
        {/* Keyed so the field resets to the URL's query after each navigation. */}
        <input
          key={query}
          id="search-q"
          name="q"
          type="search"
          defaultValue={query}
          placeholder="Search for jackets, leather, satin…"
          autoComplete="off"
          enterKeyHint="search"
          maxLength={SEARCH_QUERY_MAX}
          autoFocus={!query}
          className="field pl-11 sm:border-r-0"
        />
      </div>
      <button type="submit" className="btn btn-primary shrink-0">
        Search
      </button>
    </Form>
  );
}

const navLink = "label link-reveal text-ink-muted hover:text-ink";

function Suggestions({
  categories,
  title,
  centered = false,
}: {
  categories: Category[];
  title?: string;
  centered?: boolean;
}) {
  return (
    <nav aria-label="Collections" className={`stack gap-4 ${centered ? "items-center" : "divider pt-6"}`}>
      {title && <h2 className="eyebrow">{title}</h2>}
      <ul className={`cluster gap-x-7 gap-y-3 ${centered ? "justify-center" : ""}`}>
        <li>
          <Link href="/collections/new" className={navLink}>
            New In
          </Link>
        </li>
        {categories.map((c) => (
          <li key={c.slug}>
            <Link href={`/collections/${c.slug}`} className={navLink}>
              {c.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/* Mirrors the SearchView layout so the stream-in doesn't shift the page. */
function SearchSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading search" className="stack gap-8">
      <div className="h-12 w-full max-w-2xl border border-line" />
      <div className="divider pt-4">
        <div className="h-3 w-32 bg-surface" />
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
  );
}
