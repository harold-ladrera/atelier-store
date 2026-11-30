import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth/session";
import { AdminPageHeader } from "../admin-page-header";
import { AdminSkeleton } from "../admin-skeleton";

export const metadata: Metadata = {
  title: "Orders — Atelier admin",
  robots: { index: false, follow: false },
};

export default function AdminOrdersPage() {
  return (
    <div className="stack gap-10">
      <AdminPageHeader title="Orders">Orders from every customer, newest first.</AdminPageHeader>
      <Suspense fallback={<AdminSkeleton heading={false} />}>
        <OrdersContent />
      </Suspense>
    </div>
  );
}

// Checks the role itself: the layout gate doesn't re-run on client navigation.
async function OrdersContent() {
  await requireAdmin();
  return <p className="divider pt-6 text-sm text-ink-muted">The order list is coming next.</p>;
}
