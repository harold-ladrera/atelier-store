import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { requireAdmin } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Admin — Atelier",
  robots: { index: false, follow: false },
};

// Every page under /admin is gated here (non-admins get a 404). Admin pages,
// Server Actions and Route Handlers must still call requireAdmin() themselves.
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<div aria-busy="true" aria-label="Loading" className="container-page min-h-[50vh]" />}>
      <AdminGate>{children}</AdminGate>
    </Suspense>
  );
}

async function AdminGate({ children }: { children: ReactNode }) {
  await requireAdmin();
  return children;
}
