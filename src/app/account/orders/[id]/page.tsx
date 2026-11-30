import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth/session";
import { formatPrice } from "@/lib/catalog";
import { getOrderForUser } from "@/lib/orders";
import { AccountSkeleton } from "../../account-skeleton";
import { DetailList } from "../../detail-list";
import { OrderStatus, orderDate, orderNumber } from "../order-status";
import { RefreshWhilePending } from "./refresh-while-pending";

export const metadata: Metadata = {
  title: "Order — Atelier",
  robots: { index: false },
};

const intro: Record<string, string> = {
  paid: "Thank you — your payment is confirmed. We'll email you when your order ships.",
  processing: "Thank you — your payment is being processed. We'll confirm by email once it clears.",
  pending:
    "We're waiting for our payment provider to confirm your payment, which usually takes a few seconds. If you didn't complete checkout, you haven't been charged.",
  expired: "This checkout wasn't completed, so you haven't been charged.",
  failed: "Your payment didn't go through, so you haven't been charged.",
};

export default function OrderPage({ params }: PageProps<"/account/orders/[id]">) {
  return (
    <Suspense fallback={<AccountSkeleton />}>
      <OrderDetail params={params} />
    </Suspense>
  );
}

async function OrderDetail({ params }: Pick<PageProps<"/account/orders/[id]">, "params">) {
  const { id } = await params;
  const { user } = await requireUser(`/account/orders/${id}`);
  // Scoped to the signed-in customer: someone else's order id is a 404.
  const order = await getOrderForUser(id, user.id);
  if (!order) notFound();

  const address = order.shippingAddress;
  const units = order.items.reduce((n, i) => n + i.quantity, 0);

  return (
    <div className="stack gap-10">
      <header className="stack gap-3">
        <p className="eyebrow">
          Order {orderNumber(order.id)} · {orderDate.format(order.createdAt)}
        </p>
        <h2 className="text-h2">{order.status === "paid" ? "Order confirmed" : "Your order"}</h2>
        <OrderStatus status={order.status} />
        <p className="max-w-xl text-ink-muted">{intro[order.status]}</p>
        {order.status === "pending" && <RefreshWhilePending />}
      </header>

      <section aria-labelledby="items-title" className="stack gap-2">
        <h3 id="items-title" className="label divider pt-6">
          Items
        </h3>
        <ul className="border-b border-line">
          {order.items.map((item) => (
            <li
              key={item.id}
              className="grid grid-cols-[4rem_minmax(0,1fr)_auto] items-center gap-4 divider py-4 first:border-t-0 sm:grid-cols-[5rem_minmax(0,1fr)_auto] sm:gap-6"
            >
              <div className="media-product">
                <Image src={item.imageUrl} alt="" fill sizes="5rem" />
              </div>
              <div className="stack min-w-0 gap-1">
                <Link href={`/products/${item.productSlug}`} className="link-reveal self-start text-sm">
                  {item.productName}
                </Link>
                <p className="text-2xs text-ink-muted">
                  {item.quantity} × {formatPrice(item.unitPriceCents)}
                </p>
              </div>
              <p className="price text-right">{formatPrice(item.lineTotalCents)}</p>
            </li>
          ))}
        </ul>
        <dl className="stack gap-3 pt-4 text-sm">
          <div className="flex justify-between gap-4">
            <dt>
              Subtotal ({units} {units === 1 ? "item" : "items"})
            </dt>
            <dd className="price">{formatPrice(order.subtotalCents)}</dd>
          </div>
          <div className="flex justify-between gap-4 text-ink-muted">
            <dt>Delivery</dt>
            <dd>Complimentary</dd>
          </div>
          <div className="flex justify-between gap-4 divider pt-3 font-medium">
            <dt>Total</dt>
            <dd className="price">{formatPrice(order.totalCents)}</dd>
          </div>
        </dl>
      </section>

      {(order.email || address) && (
        <section aria-labelledby="delivery-title" className="stack gap-6">
          <h3 id="delivery-title" className="label divider pt-6">
            Delivery
          </h3>
          <DetailList
            columns={2}
            items={[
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
              ...(order.email ? [{ term: "Confirmation sent to", value: order.email }] : []),
            ]}
          />
        </section>
      )}

      <Link href="/account/orders" className="btn btn-ghost self-start">
        All orders
      </Link>
    </div>
  );
}
