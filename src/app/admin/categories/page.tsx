import type { Metadata } from "next";
import { Suspense } from "react";
import { getAdminCategories } from "@/lib/admin/catalog";
import { requireAdmin } from "@/lib/auth/session";
import { AdminPageHeader } from "../admin-page-header";
import { AdminSkeleton } from "../admin-skeleton";
import { CategoryRow } from "./category-row";
import { CreateCategoryForm } from "./create-category-form";

export const metadata: Metadata = {
  title: "Categories — Atelier admin",
  robots: { index: false, follow: false },
};

export default function AdminCategoriesPage() {
  return (
    <div className="stack gap-10">
      <AdminPageHeader title="Categories">The collections products are grouped into.</AdminPageHeader>
      <Suspense fallback={<AdminSkeleton heading={false} />}>
        <CategoriesContent />
      </Suspense>
    </div>
  );
}

// Checks the role itself: the layout gate doesn't re-run on client navigation.
async function CategoriesContent() {
  await requireAdmin();
  const rows = await getAdminCategories();

  return (
    <div className="stack gap-10">
      <CreateCategoryForm />

      <div className="stack gap-6">
        <div className="stack gap-1 text-sm text-ink-muted">
          <p role="status">
            {rows.length} {rows.length === 1 ? "category" : "categories"}
          </p>
          <p>
            Renaming changes the storefront menu and collection titles. The address stays the same. A category can be
            deleted once it has no products.
          </p>
        </div>

        {rows.length === 0 ? (
          <p className="divider pt-6 text-ink-muted">No categories yet.</p>
        ) : (
          // Scrolls sideways on narrow screens instead of squeezing the columns.
          <div className="-mx-gutter overflow-x-auto px-gutter lg:mx-0 lg:px-0">
            <table className="w-full min-w-[48rem] border-b border-line text-left text-sm">
              <caption className="sr-only">Categories</caption>
              <thead>
                <tr className="eyebrow">
                  <th scope="col" className="pb-3 font-medium">
                    Name
                  </th>
                  <th scope="col" className="pb-3 font-medium">
                    Address
                  </th>
                  <th scope="col" className="pb-3 pr-6 text-right font-medium">
                    Products
                  </th>
                  <th scope="col" className="pb-3 font-medium">
                    <span className="sr-only">Delete</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <CategoryRow key={c.id} category={c} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
