import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { ArrowRightIcon } from "@/components/icons";
import { requireUser } from "@/lib/auth/session";
import { formatPrice } from "@/lib/catalog";
import { getOrdersForUser } from "@/lib/orders";
import { AccountSkeleton } from "./account-skeleton";
import { DetailList } from "@/components/detail-list";
import { OrderStatus, orderDate, orderNumber } from "@/components/order-status";

export const metadata: Metadata = {
  title: "Account — Atelier",
  robots: { index: false },
};

// The layout's boundary only covers direct visits; navigating here from another
// account page re-renders below the layout, so the session read needs its own.
export default function AccountOverviewPage() {
  return (
    <Suspense fallback={<AccountSkeleton />}>
      <Overview />
    </Suspense>
  );
}

async function Overview() {
  const { user } = await requireUser("/account");
  const firstName = user.name.trim().split(/\s+/)[0];
  // Scoped to the signed-in customer, same query (and filtering) as /account/orders.
  const recentOrders = await getOrdersForUser(user.id, { limit: 3 });

  return (
    <div className="stack gap-8">
      <header className="stack gap-2">
        <h2 className="text-h2 break-words">{firstName ? `Welcome back, ${firstName}` : "Welcome back"}</h2>
        <p className="text-ink-muted">Review your details and pick up where you left off.</p>
      </header>

      {/* 1px gaps over a line-coloured ground draw hairlines between cells. */}
      <ul className="grid gap-px border border-line bg-line md:grid-cols-2">
        {recentOrders.length > 0 ? (
          <Panel title="Recent orders" href="/account/orders" linkLabel="View all orders" wide>
            <ul aria-label="Recent orders" className="border-b border-line">
              {recentOrders.map((order) => (
                <li key={order.id} className="divider">
                  <Link
                    href={`/account/orders/${order.id}`}
                    className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-4"
                  >
                    <div className="stack min-w-0 gap-1">
                      <p className="eyebrow">
                        Order {orderNumber(order.id)} · {orderDate.format(order.createdAt)}
                      </p>
                      <OrderStatus status={order.status} />
                    </div>
                    <p className="cluster gap-3">
                      <span className="price">{formatPrice(order.totalCents)}</span>
                      <ArrowRightIcon aria-hidden="true" className="transition-transform group-hover:translate-x-0.5" />                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        ) : (
          <Panel title="Orders" href="/collections/new" linkLabel="Shop New In" wide>
            <p className="text-sm text-ink-muted">
              You haven&apos;t placed an order yet. Your orders and their payment status will appear here.
            </p>
          </Panel>
        )}
        <Panel title="Account details" href="/account/details" linkLabel="View details">
          <DetailList
            items={[
              { term: "Name", value: user.name },
              { term: "Email", value: user.email },
            ]}
          />
        </Panel>
        <Panel title="New arrivals" href="/collections/new" linkLabel="Shop New In">
          <p className="text-sm text-ink-muted">
            The latest pieces from the atelier, made in small runs and released each season.
          </p>
        </Panel>
      </ul>
    </div>
  );
}

function Panel({
  title,
  href,
  linkLabel,
  wide = false,
  children,
}: {
  title: string;
  href: string;
  linkLabel: string;
  /** Spans both columns from `md`. */
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <li className={`stack gap-6 bg-paper p-6 lg:p-8 ${wide ? "md:col-span-2" : ""}`}>
      <h3 className="label">{title}</h3>
      <div className="flex-1">{children}</div>
      <Link href={href} className="btn btn-ghost self-start">
        {linkLabel}
        <ArrowRightIcon />
      </Link>
    </li>
  );
}
