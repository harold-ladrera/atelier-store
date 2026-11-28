import { Suspense, type ReactNode } from "react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { requireUser } from "@/lib/auth/session";

// Every page under /account is gated here. Pages that read user data (and any
// Server Action / Route Handler touching it) must still call requireUser()
// themselves: layouts don't re-render on every client navigation.
export default function AccountLayout({ children }: LayoutProps<"/account">) {
  return (
    <>
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Account" }]} />
      <section aria-labelledby="account-title" className="container-page stack gap-8 pb-section">
        <header className="stack max-w-xl gap-3">
          <p className="eyebrow">Your account</p>
          <h1 id="account-title" className="text-h1">
            Account
          </h1>
        </header>
        <Suspense fallback={<AccountSkeleton />}>
          <AccountGate>{children}</AccountGate>
        </Suspense>
      </section>
    </>
  );
}

async function AccountGate({ children }: { children: ReactNode }) {
  await requireUser("/account");
  return children;
}

function AccountSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading account" className="divider stack max-w-xl gap-6 pt-6">
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="stack gap-2">
          <div className="h-3 w-20 bg-surface" />
          <div className="h-4 w-48 bg-surface" />
        </div>
      ))}
    </div>
  );
}
