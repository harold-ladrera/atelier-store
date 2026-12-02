import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRightIcon } from "@/components/icons";
import { requireUser } from "@/lib/auth/session";
import { formatPrice } from "@/lib/catalog";
import { getOrdersForUser } from "@/lib/orders";
import { AccountSkeleton } from "../account-skeleton";
import { OrderStatus, orderDate, orderNumber } from "@/components/order-status";

export const metadata: Metadata = {
  title: "Orders — Atelier",
  robots: { index: false },
};

export default function OrdersPage() {
  return (
    <div className="stack gap-10">
      <header className="stack gap-2">
        <h2 className="text-h2">Orders</h2>
        <p className="text-ink-muted">Everything you&apos;ve ordered from the atelier.</p>
      </header>
      <Suspense fallback={<AccountSkeleton heading={false} />}>
        <OrderList />
      </Suspense>
    </div>
  );
}

async function OrderList() {
  const { user } = await requireUser("/account/orders");
  const orders = await getOrdersForUser(user.id);

  if (orders.length === 0) {
    return (
      <div className="stack items-start gap-6 divider pt-6">
        <p className="text-ink-muted">You haven&apos;t placed an order yet.</p>
        <Link href="/collections/new" className="btn btn-ghost">
          Shop New In
          <ArrowRightIcon />
        </Link>
      </div>
    );
  }

  return (
    <ul aria-label="Your orders" className="border-b border-line">
      {orders.map((order) => {
        const units = order.items.reduce((n, i) => n + i.quantity, 0);
        return (
          <li key={order.id} className="divider">
            <Link
              href={`/account/orders/${order.id}`}
              className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-6 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-6"
            >
              <div aria-hidden="true" className="hidden gap-1 sm:flex">
                {order.items.slice(0, 3).map((item, i) => (
                  <div key={i} className="media-product w-12">
                    <Image src={item.imageUrl} alt="" fill sizes="3rem" />
                  </div>
                ))}
              </div>
              <div className="stack min-w-0 gap-1">
                <p className="eyebrow">
                  Order {orderNumber(order.id)} · {orderDate.format(order.createdAt)}
                </p>
                <p className="truncate text-sm group-hover:underline">
                  {order.items.map((i) => i.productName).join(", ")}
                </p>
                <OrderStatus status={order.status} />
              </div>
              <p className="price text-right">
                {formatPrice(order.totalCents)}
                <span className="block text-2xs text-ink-muted">
                  {units} {units === 1 ? "item" : "items"}
                </span>
              </p>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
