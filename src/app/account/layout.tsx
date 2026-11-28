import { Suspense, type ReactNode } from "react";
import { requireUser } from "@/lib/auth/session";
import { AccountBreadcrumbs, AccountNav } from "./account-nav";
import { AccountSkeleton } from "./account-skeleton";

// Every page under /account is gated here. Pages that read user data (and any
// Server Action / Route Handler touching it) must still call requireUser()
// themselves: layouts don't re-render on every client navigation.
//
// The breadcrumbs, heading and nav hold no user data, so they stay in the
// static shell; only the page content waits on the session.
export default function AccountLayout({ children }: LayoutProps<"/account">) {
  return (
    <>
      <AccountBreadcrumbs />
      <section aria-labelledby="account-title" className="container-page stack gap-8 pb-section">
        <header className="stack max-w-xl gap-3">
          <p className="eyebrow">Your account</p>
          <h1 id="account-title" className="text-h1">
            Account
          </h1>
        </header>

        <div className="grid gap-8 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-12 xl:grid-cols-[14rem_minmax(0,1fr)] xl:gap-20">
          <div className="lg:divider lg:pt-6">
            <AccountNav />
          </div>
          <div className="min-w-0 lg:divider lg:pt-6">
            {/* Covers direct visits only. Client navigations between account pages
                re-render below this layout, so each page needs its own boundary. */}
            <Suspense fallback={<AccountSkeleton />}>
              <AccountGate>{children}</AccountGate>
            </Suspense>
          </div>
        </div>
      </section>
    </>
  );
}

async function AccountGate({ children }: { children: ReactNode }) {
  await requireUser("/account");
  return children;
}
