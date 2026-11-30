import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth/session";
import { AdminPageHeader } from "../admin-page-header";
import { AdminSkeleton } from "../admin-skeleton";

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
  return <p className="divider pt-6 text-sm text-ink-muted">Category management is coming next.</p>;
}
