import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { requireAdmin } from "@/lib/auth/session";
import { AdminBreadcrumbs, AdminNav } from "./admin-nav";
import { AdminSkeleton } from "./admin-skeleton";

export const metadata: Metadata = {
  title: "Admin — Atelier",
  robots: { index: false, follow: false },
};

// Every page under /admin is gated here. Non-admins get a 404 and anonymous
// visitors go to sign-in. Unlike /account, the whole admin shell (breadcrumbs,
// nav) renders inside the gate, so nothing about the admin area reaches a
// non-admin, not even in the prerendered shell.
//
// The gate only covers the first render: layouts don't re-render on client
// navigation, and Server Actions are public POST endpoints. Every admin page,
// Server Action and Route Handler must call requireAdmin() itself
// (`npm run check:admin` enforces this).
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<div aria-busy="true" aria-label="Loading" className="container-page min-h-[50vh]" />}>
      <AdminGate>{children}</AdminGate>
    </Suspense>
  );
}

async function AdminGate({ children }: { children: ReactNode }) {
  await requireAdmin();
  return (
    <>
      <AdminBreadcrumbs />
      <section aria-labelledby="admin-title" className="container-page stack gap-8 pb-section">
        <header className="stack max-w-xl gap-3">
          <p className="eyebrow">Atelier admin</p>
          <h1 id="admin-title" className="text-h1">
            Admin
          </h1>
        </header>

        <div className="grid gap-8 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-12 xl:grid-cols-[14rem_minmax(0,1fr)] xl:gap-20">
          <div className="lg:divider lg:pt-6">
            <AdminNav />
          </div>
          <div className="min-w-0 lg:divider lg:pt-6">
            {/* Covers direct visits only. Client navigations between admin pages
                re-render below this layout, so each page needs its own boundary. */}
            <Suspense fallback={<AdminSkeleton />}>{children}</Suspense>
          </div>
        </div>
      </section>
    </>
  );
}
