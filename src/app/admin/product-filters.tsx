import Link from "next/link";
import type { ProductFilters as Filters } from "@/lib/admin/validation";

/**
 * Category and availability filters for the product and inventory lists. A plain
 * GET form, so filtering works before hydration and the URL is shareable.
 */
export function ProductFilters({
  filters,
  categories,
  clearHref,
  label,
}: {
  filters: Filters;
  categories: { slug: string; name: string }[];
  /** The unfiltered list. */
  clearHref: string;
  label: string;
}) {
  return (
    <form method="get" className="flex flex-wrap items-end gap-4" aria-label={label}>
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
        <Link href={clearHref} className="btn btn-ghost self-center">
          Clear
        </Link>
      )}
    </form>
  );
}
