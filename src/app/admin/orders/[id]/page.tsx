import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DetailList } from "@/components/detail-list";
import { OrderStatus, adminStatusLabel, orderDate, orderNumber } from "@/components/order-status";
import type { OrderStatus as Status } from "@/db/schema";
import { getAdminCustomerOrderCounts, getAdminOrder } from "@/lib/admin/orders";
import { requireAdmin } from "@/lib/auth/session";
import { formatPrice } from "@/lib/catalog";
import { stripeDashboardUrl } from "@/lib/stripe";
import { AdminPageHeader } from "../../admin-page-header";
import { AdminSkeleton } from "../../admin-skeleton";

export const metadata: Metadata = {
  title: "Order — Atelier admin",
  robots: { index: false, follow: false },
};

export default function AdminOrderPage({ params }: PageProps<"/admin/orders/[id]">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <OrderDetail params={params} />
    </Suspense>
  );
}

const dateTime = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "long" });

/** What the status means for stock and money, so the admin knows what (not) to do. */
const statusNote: Record<Status, string> = {
  pending:
    "The customer is at Stripe Checkout or left it open. Its stock is held until the session expires, then returned automatically.",
  processing:
    "The customer completed Checkout with a payment method that takes time to clear. Stock stays held until Stripe confirms or fails the payment.",
  paid: "Stripe confirmed the payment. Refunds and disputes are handled in the Stripe Dashboard.",
  expired: "The checkout wasn't completed. The customer wasn't charged and the held stock was returned.",
  failed: "The payment failed or the checkout couldn't be created. The customer wasn't charged and the held stock was returned.",
};

// Checks the role itself: the layout gate doesn't re-run on client navigation.
async function OrderDetail({ params }: Pick<PageProps<"/admin/orders/[id]">, "params">) {
  await requireAdmin();
  const { id } = await params;
  const order = await getAdminOrder(id);
  if (!order) notFound();

  const customerOrders = await getAdminCustomerOrderCounts(order.userId);
  const address = order.shippingAddress;
  const units = order.items.reduce((n, i) => n + i.quantity, 0);
  const paidOrders = customerOrders.paid ?? 0;
  const allOrders = Object.values(customerOrders).reduce((a, b) => a + b, 0);

  const timeline: { term: string; value: string }[] = [
    { term: "Placed", value: dateTime.format(order.createdAt) },
    ...(order.status === "pending" ? [{ term: "Checkout expires", value: dateTime.format(order.expiresAt) }] : []),
    ...(order.paidAt ? [{ term: "Paid", value: dateTime.format(order.paidAt) }] : []),
    ...(order.stockReleasedAt ? [{ term: "Stock returned", value: dateTime.format(order.stockReleasedAt) }] : []),
    { term: "Last updated", value: dateTime.format(order.updatedAt) },
  ];

  return (
    <div className="stack gap-10">
      <AdminPageHeader
        title={`Order ${orderNumber(order.id)}`}
        action={
          <Link href="/admin/orders" className="btn btn-ghost">
            All orders
          </Link>
        }
      >
        Placed {dateTime.format(order.createdAt)} by {order.user.email}.
      </AdminPageHeader>

      <div className="stack gap-2 bg-surface px-4 py-4 sm:px-6 sm:py-5">
        <OrderStatus status={order.status} label={adminStatusLabel[order.status]} />
        <p className="max-w-xl text-sm text-ink-muted">{statusNote[order.status]}</p>
      </div>

      <section aria-labelledby="items-title" className="stack gap-2">
        <h3 id="items-title" className="label divider pt-6">
          Items
        </h3>
        <ul className="border-b border-line">
          {order.items.map((item) => (
            <li
              key={item.id}
              className="grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-4 divider py-4 first:border-t-0 sm:grid-cols-[4rem_minmax(0,1fr)_auto] sm:gap-6"
            >
              <div className="media-product">
                <Image src={item.imageUrl} alt="" fill sizes="4rem" />
              </div>
              <div className="stack min-w-0 gap-1">
                <Link href={`/admin/products/${item.productId}`} className="link-reveal self-start text-sm">
                  {item.productName}
                </Link>
                <p className="text-2xs text-ink-muted">
                  {item.productSlug} · {item.quantity} × {formatPrice(item.unitPriceCents)}
                </p>
              </div>
              <p className="price text-right">{formatPrice(item.lineTotalCents)}</p>
            </li>
          ))}
        </ul>
        <p className="text-2xs text-ink-muted">Names, images and prices as they were when the order was placed.</p>
        <dl className="stack gap-3 pt-4 text-sm">
          <div className="flex justify-between gap-4">
            <dt>
              Subtotal ({units} {units === 1 ? "item" : "items"})
            </dt>
            <dd className="price">{formatPrice(order.subtotalCents)}</dd>
          </div>
          <div className="flex justify-between gap-4 divider pt-3 font-medium">
            <dt>Total charged</dt>
            <dd className="price">{formatPrice(order.totalCents)}</dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="customer-title" className="stack gap-6">
        <h3 id="customer-title" className="label divider pt-6">
          Customer
        </h3>
        <DetailList
          columns={2}
          items={[
            { term: "Account", value: `${order.user.name}\n${order.user.email}` },
            {
              term: "Order history",
              value: `${paidOrders} paid of ${allOrders} ${allOrders === 1 ? "order" : "orders"}\nCustomer since ${orderDate.format(order.user.createdAt)}`,
            },
            ...(order.email ? [{ term: "Email at checkout", value: order.email }] : []),
            ...(order.shippingName || address
              ? [
                  {
                    term: "Ship to",
                    value: [
                      order.shippingName,
                      address?.line1,
                      address?.line2,
                      [address?.city, address?.state, address?.postalCode].filter(Boolean).join(", "),
                      address?.country,
                    ]
                      .filter(Boolean)
                      .join("\n"),
                  },
                ]
              : []),
          ]}
        />
        {!order.email && !address && (
          <p className="text-sm text-ink-muted">Stripe hasn&apos;t sent contact or shipping details for this order.</p>
        )}
      </section>

      <section aria-labelledby="payment-title" className="stack gap-6">
        <h3 id="payment-title" className="label divider pt-6">
          Payment
        </h3>
        <dl className="grid gap-6 sm:grid-cols-2 sm:gap-x-12">
          <div className="stack min-w-0 gap-1">
            <dt className="eyebrow">Payment</dt>
            <dd className="break-all">
              {order.stripePaymentIntentId ? (
                <a
                  href={stripeDashboardUrl(`payments/${order.stripePaymentIntentId}`)}
                  target="_blank"
                  rel="noreferrer"
                  className="link-reveal"
                >
                  {order.stripePaymentIntentId}
                  <span className="sr-only"> (opens the Stripe Dashboard in a new tab)</span>
                </a>
              ) : (
                <span className="text-ink-muted">Not reported yet</span>
              )}
            </dd>
          </div>
          <div className="stack min-w-0 gap-1">
            <dt className="eyebrow">Checkout Session</dt>
            <dd className="break-all">
              {order.stripeCheckoutSessionId ?? <span className="text-ink-muted">Never created</span>}
            </dd>
          </div>
          <div className="stack min-w-0 gap-1">
            <dt className="eyebrow">Order id</dt>
            <dd className="break-all">{order.id}</dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="timeline-title" className="stack gap-6">
        <h3 id="timeline-title" className="label divider pt-6">
          Timeline
        </h3>
        <DetailList columns={2} items={timeline} />
      </section>
    </div>
  );
}
