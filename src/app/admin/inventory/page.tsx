import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { StockIndicator } from "@/components/stock-indicator";
import { getAdminCategoryOptions } from "@/lib/admin/catalog";
import { getInventory } from "@/lib/admin/inventory";
import { productFiltersSchema } from "@/lib/admin/validation";
import { requireAdmin } from "@/lib/auth/session";
import { AdminPageHeader } from "../admin-page-header";
import { AdminSkeleton } from "../admin-skeleton";
import { ProductFilters } from "../product-filters";
import { StockForm } from "../products/stock-form";
import { AdjustForm } from "./adjust-form";

export const metadata: Metadata = {
  title: "Inventory — Atelier admin",
  robots: { index: false, follow: false },
};

export default function AdminInventoryPage({ searchParams }: PageProps<"/admin/inventory">) {
  return (
    <div className="stack gap-10">
      <AdminPageHeader title="Inventory">
        Live stock for every piece, sold out and low stock first.
      </AdminPageHeader>
      <Suspense fallback={<AdminSkeleton heading={false} />}>
        <InventoryList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

// Checks the role itself: the layout gate doesn't re-run on client navigation.
async function InventoryList({ searchParams }: Pick<PageProps<"/admin/inventory">, "searchParams">) {
  await requireAdmin();
  const params = await searchParams;
  const filters = productFiltersSchema.parse({
    category: typeof params.category === "string" ? params.category : undefined,
    stock: typeof params.stock === "string" ? params.stock : undefined,
  });
  const [rows, categories] = await Promise.all([getInventory(filters), getAdminCategoryOptions()]);
  const filtered = Boolean(filters.category || filters.stock);

  return (
    <div className="stack gap-6">
      <ProductFilters filters={filters} categories={categories} clearHref="/admin/inventory" label="Filter inventory" />

      <div className="stack gap-1 text-sm text-ink-muted">
        <p role="status">
          {rows.length} {rows.length === 1 ? "product" : "products"}
          {filtered && " match these filters"}
        </p>
        <p>
          <strong className="font-medium text-ink">Available</strong> is what customers can buy. It excludes units{" "}
          <strong className="font-medium text-ink">held</strong> by open checkouts, which come back automatically if a
          checkout expires. Use <em>Set</em> after a stock count and <em>Add or remove</em> for deliveries and
          write-offs.
        </p>
      </div>

      {rows.length === 0 ? (
        <p className="divider pt-6 text-ink-muted">
          {filtered ? "No products match these filters." : "No products yet."}
        </p>
      ) : (
        // Scrolls sideways on narrow screens instead of squeezing the columns.
        <div className="-mx-gutter overflow-x-auto px-gutter lg:mx-0 lg:px-0">
          <table className="w-full min-w-[56rem] border-b border-line text-left text-sm">
            <caption className="sr-only">Inventory</caption>
            <thead>
              <tr className="eyebrow">
                <th scope="col" className="pb-3 font-medium">
                  Product
                </th>
                <th scope="col" className="pb-3 font-medium">
                  Available
                </th>
                <th scope="col" className="pb-3 text-right font-medium">
                  Held
                </th>
                <th scope="col" className="pb-3 pr-6 text-right font-medium">
                  On hand
                </th>
                <th scope="col" className="pb-3 font-medium">
                  Set
                </th>
                <th scope="col" className="pb-3 font-medium">
                  Add or remove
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
                        <span className="text-2xs text-ink-muted">{p.category}</span>
                      </div>
                    </div>
                  </td>
                  <td className="py-4 pr-4">
                    <div className="stack gap-1">
                      <span className="tabular-nums">{p.stock}</span>
                      <StockIndicator stock={p.stock} />
                    </div>
                  </td>
                  <td className="py-4 pr-4 text-right tabular-nums">{p.held}</td>
                  <td className="py-4 pr-6 text-right tabular-nums">{p.stock + p.held}</td>
                  <td className="py-4 pr-4">
                    <StockForm productId={p.id} name={p.name} stock={p.stock} />
                  </td>
                  <td className="py-4">
                    <AdjustForm productId={p.id} name={p.name} />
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
