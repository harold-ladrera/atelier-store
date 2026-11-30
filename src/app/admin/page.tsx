import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth/session";
import { AdminSkeleton } from "./admin-skeleton";

// No overview yet: /admin opens the product list.
export default function AdminPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <AdminIndex />
    </Suspense>
  );
}

async function AdminIndex(): Promise<never> {
  await requireAdmin();
  redirect("/admin/products");
}
