import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { ProductPrice } from "@/components/product-price";
import { StockIndicator } from "@/components/stock-indicator";
import { getAdminCategoryOptions, getAdminProducts } from "@/lib/admin/catalog";
import { productFiltersSchema, type ProductFilters } from "@/lib/admin/validation";
import { requireAdmin } from "@/lib/auth/session";
import { AdminPageHeader } from "../admin-page-header";
import { AdminSkeleton } from "../admin-skeleton";
import { StockForm } from "./stock-form";

export const metadata: Metadata = {
  title: "Products — Atelier admin",
  robots: { index: false, follow: false },
};

export default function AdminProductsPage({ searchParams }: PageProps<"/admin/products">) {
  return (
    <div className="stack gap-10">
      <AdminPageHeader
        title="Products"
        action={
          <Link href="/admin/products/new" className="btn btn-primary">
            New product
          </Link>
        }
      >
        Every piece in the catalog, with its live stock.
      </AdminPageHeader>
      <Suspense fallback={<AdminSkeleton heading={false} />}>
        <ProductList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

// Checks the role itself: the layout gate doesn't re-run on client navigation.
async function ProductList({ searchParams }: Pick<PageProps<"/admin/products">, "searchParams">) {
  await requireAdmin();
  const params = await searchParams;
  const filters = productFiltersSchema.parse({
    category: typeof params.category === "string" ? params.category : undefined,
    stock: typeof params.stock === "string" ? params.stock : undefined,
  });
  const [rows, categories] = await Promise.all([getAdminProducts(filters), getAdminCategoryOptions()]);
  const filtered = Boolean(filters.category || filters.stock);

  return (
    <div className="stack gap-6">
      <Filters filters={filters} categories={categories} />

      <p className="text-sm text-ink-muted" role="status">
        {rows.length} {rows.length === 1 ? "product" : "products"}
        {filtered && " match these filters"}
      </p>

      {rows.length === 0 ? (
        <p className="divider pt-6 text-ink-muted">
          {filtered ? "No products match these filters." : "No products yet. Create the first one."}
        </p>
      ) : (
        // Scrolls sideways on narrow screens instead of squeezing the columns.
        <div className="-mx-gutter overflow-x-auto px-gutter lg:mx-0 lg:px-0">
          <table className="w-full min-w-[46rem] border-b border-line text-left text-sm">
            <caption className="sr-only">Products</caption>
            <thead>
              <tr className="eyebrow">
                <th scope="col" className="pb-3 font-medium">
                  Product
                </th>
                <th scope="col" className="pb-3 font-medium">
                  Category
                </th>
                <th scope="col" className="pb-3 font-medium">
                  Price
                </th>
                <th scope="col" className="pb-3 font-medium">
                  Stock
                </th>
                <th scope="col" className="pb-3 font-medium">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className="divider align-top">
                  <td className="py-4 pr-4">
                    <div className="flex items-start gap-3">
                      <div className="media-product w-12 shrink-0">
                        <Image src={p.imageUrl} alt="" fill sizes="3rem" />
                      </div>
                      <div className="stack min-w-0 gap-1">
                        <Link href={`/admin/products/${p.id}`} className="link-reveal self-start">
                          {p.name}
                        </Link>
                        <span className="text-2xs text-ink-muted">
                          {p.slug}
                          {p.badge && ` · ${p.badge}`}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="py-4 pr-4">{p.category}</td>
                  <td className="py-4 pr-4">
                    <span className="price stack gap-0.5">
                      <ProductPrice product={p} />
                    </span>
                  </td>
                  <td className="py-4 pr-4">
                    <div className="stack gap-2">
                      <StockIndicator stock={p.stock} />
                      <StockForm productId={p.id} name={p.name} stock={p.stock} />
                    </div>
                  </td>
                  <td className="py-4 text-right">
                    <Link href={`/admin/products/${p.id}`} className="label link-reveal">
                      Edit<span className="sr-only"> {p.name}</span>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/** A plain GET form, so filtering works before hydration and the URL is shareable. */
function Filters({ filters, categories }: { filters: ProductFilters; categories: { slug: string; name: string }[] }) {
  return (
    <form method="get" className="flex flex-wrap items-end gap-4" aria-label="Filter products">
      <div className="stack gap-2">
        <label htmlFor="filter-category" className="label">
          Category
        </label>
        <select id="filter-category" name="category" defaultValue={filters.category ?? ""} className="field w-48">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <div className="stack gap-2">
        <label htmlFor="filter-stock" className="label">
          Availability
        </label>
        <select id="filter-stock" name="stock" defaultValue={filters.stock ?? ""} className="field w-48">
          <option value="">Any</option>
          <option value="low">Low stock</option>
          <option value="out">Sold out</option>
        </select>
      </div>
      <button type="submit" className="btn btn-secondary">
        Apply
      </button>
      {(filters.category || filters.stock) && (
        <Link href="/admin/products" className="btn btn-ghost self-center">
          Clear
        </Link>
      )}
    </form>
  );
}
