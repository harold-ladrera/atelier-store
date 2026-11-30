import type { Metadata } from "next";
import { Suspense } from "react";
import { getAdminCategoryOptions } from "@/lib/admin/catalog";
import { requireAdmin } from "@/lib/auth/session";
import { AdminPageHeader } from "../../admin-page-header";
import { AdminSkeleton } from "../../admin-skeleton";
import { ProductForm } from "../product-form";

export const metadata: Metadata = {
  title: "New product — Atelier admin",
  robots: { index: false, follow: false },
};

export default function NewProductPage() {
  return (
    <div className="stack gap-10">
      <AdminPageHeader title="New product">It appears in the store as soon as it&apos;s created.</AdminPageHeader>
      <Suspense fallback={<AdminSkeleton heading={false} />}>
        <NewProduct />
      </Suspense>
    </div>
  );
}

// Checks the role itself: the layout gate doesn't re-run on client navigation.
async function NewProduct() {
  await requireAdmin();
  const categories = await getAdminCategoryOptions();

  if (categories.length === 0) {
    return <p className="divider pt-6 text-ink-muted">Add a category first: every product belongs to one.</p>;
  }

  return (
    <ProductForm
      mode="create"
      categories={categories}
      defaults={{
        name: "",
        slug: "",
        categoryId: "",
        priceCents: "",
        compareAtPriceCents: "",
        colors: "1",
        badge: "",
        imageUrl: "",
        description: "",
        details: "",
        stock: "0",
      }}
    />
  );
}
