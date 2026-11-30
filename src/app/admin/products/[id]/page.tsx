import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowRightIcon } from "@/components/icons";
import { StockIndicator } from "@/components/stock-indicator";
import { getAdminCategoryOptions, getAdminProduct } from "@/lib/admin/catalog";
import { centsToInput } from "@/lib/admin/validation";
import { requireAdmin } from "@/lib/auth/session";
import { AdminPageHeader } from "../../admin-page-header";
import { AdminSkeleton } from "../../admin-skeleton";
import { ProductForm } from "../product-form";
import { StockForm } from "../stock-form";

export const metadata: Metadata = {
  title: "Edit product — Atelier admin",
  robots: { index: false, follow: false },
};

export default function EditProductPage({ params, searchParams }: PageProps<"/admin/products/[id]">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <EditProduct params={params} searchParams={searchParams} />
    </Suspense>
  );
}

const updatedAt = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" });

// Checks the role itself: the layout gate doesn't re-run on client navigation.
async function EditProduct({ params, searchParams }: PageProps<"/admin/products/[id]">) {
  await requireAdmin();
  const { id } = await params;
  // Only plain positive integers; "1e3" or "01" are not product ids.
  const product = /^[1-9]\d{0,9}$/.test(id) ? await getAdminProduct(Number(id)) : null;
  if (!product) notFound();

  const [categories, { created }] = await Promise.all([getAdminCategoryOptions(), searchParams]);

  return (
    <div className="stack gap-10">
      <AdminPageHeader
        title={product.name}
        action={
          <Link href={`/products/${product.slug}`} className="btn btn-ghost">
            View in store
            <ArrowRightIcon />
          </Link>
        }
      >
        Last updated {updatedAt.format(product.updatedAt)}.
      </AdminPageHeader>

      {created === "1" && (
        <p role="status" className="border border-line px-4 py-3 text-sm">
          Product created. It&apos;s now live in the store.
        </p>
      )}

      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_16rem] xl:gap-12">
        <ProductForm
          mode="edit"
          productId={product.id}
          slug={product.slug}
          categories={categories}
          defaults={{
            name: product.name,
            categoryId: String(product.categoryId),
            priceCents: centsToInput(product.priceCents),
            compareAtPriceCents:
              product.compareAtPriceCents === null ? "" : centsToInput(product.compareAtPriceCents),
            colors: String(product.colors),
            badge: product.badge ?? "",
            imageUrl: product.imageUrl,
            description: product.description,
            details: product.details.join("\n"),
          }}
        />

        <aside className="stack gap-10">
          {/* Separate from the details form: stock is saved on its own, guarded
              against reservations made since this page loaded. */}
          <section aria-labelledby="availability-title" className="stack gap-4">
            <h3 id="availability-title" className="label divider pt-6">
              Availability
            </h3>
            <StockIndicator stock={product.stock} />
            <StockForm productId={product.id} name={product.name} stock={product.stock} />
            <p className="text-2xs text-ink-muted">Units available. Set 0 to show the piece as sold out.</p>
          </section>

          <section aria-labelledby="preview-title" className="stack gap-4">
            <h3 id="preview-title" className="label divider pt-6">
              Image
            </h3>
            <div className="media-product w-40">
              <Image src={product.imageUrl} alt={product.name} fill sizes="10rem" />
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
