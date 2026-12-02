import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth/session";
import { ArrowRightIcon, CheckIcon } from "@/components/icons";
import { formatPrice } from "@/lib/catalog";
import type { OrderStatus as Status } from "@/db/schema";
import { getOrderForUser } from "@/lib/orders";
import { AccountSkeleton } from "../../account-skeleton";
import { DetailList } from "@/components/detail-list";
import { OrderStatus, orderDate, orderNumber } from "@/components/order-status";
import { RefreshWhilePending } from "./refresh-while-pending";

export const metadata: Metadata = {
  title: "Order — Atelier",
  robots: { index: false },
};

const heading: Record<Status, string> = {
  paid: "Order confirmed",
  processing: "Order received",
  pending: "Confirming your order",
  expired: "Checkout not completed",
  failed: "Payment unsuccessful",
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
        <h2 className="text-h2">{heading[order.status]}</h2>
        <OrderStatus status={order.status} />
      </header>

      <ConfirmationPanel status={order.status} email={order.email} paidAt={order.paidAt} />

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

      <NextSteps status={order.status} />
    </div>
  );
}

/**
 * The payment outcome, from the order's own status, which only the Stripe
 * webhook moves to processing or paid. A live region, so the change is
 * announced when the pending poll re-renders the page.
 */
function ConfirmationPanel({ status, email, paidAt }: { status: Status; email: string | null; paidAt: Date | null }) {
  const to = email ? <span className="text-ink">{email}</span> : "your email address";
  const content = {
    paid: {
      title: "Thank you — your payment is confirmed",
      body: (
        <>
          {paidAt && <>Paid on {orderDate.format(paidAt)}. </>}A confirmation has been sent to {to}, and we&apos;ll
          email you again when your order ships.
        </>
      ),
    },
    processing: {
      title: "Thank you — your payment is processing",
      body: (
        <>
          Some payment methods take a few days to clear. Your pieces are held for you meanwhile, and we&apos;ll write to{" "}
          {to} once the payment is confirmed.
        </>
      ),
    },
    pending: {
      title: "Waiting for payment confirmation",
      body: (
        <>
          Our payment provider usually confirms within a few seconds and this page will update on its own. If you
          didn&apos;t complete checkout, you haven&apos;t been charged.
        </>
      ),
    },
    expired: {
      title: "This checkout wasn't completed",
      body: <>You haven&apos;t been charged.</>,
    },
    failed: {
      title: "Your payment didn't go through",
      body: <>You haven&apos;t been charged.</>,
    },
  }[status];

  return (
    <div
      aria-live="polite"
      className={`grid gap-4 bg-surface px-4 py-4 sm:px-6 sm:py-5 ${status === "paid" ? "grid-cols-[auto_minmax(0,1fr)]" : ""}`}
    >
      {status === "paid" && (
        <span className="grid size-9 place-items-center rounded-pill bg-success text-paper">
          <CheckIcon strokeWidth={1.75} />
        </span>
      )}
      <div className="stack gap-2">
        <p className="font-medium">{content.title}</p>
        <p className="max-w-xl text-sm text-ink-muted">{content.body}</p>
        {status === "pending" && <RefreshWhilePending />}
      </div>
    </div>
  );
}

/** What the customer can do from here, by status. */
function NextSteps({ status }: { status: Status }) {
  const unpaid = status === "expired" || status === "failed";
  return (
    <div className="stack gap-4 divider pt-6">
      {unpaid && (
        <p className="max-w-xl text-sm text-ink-muted">
          {status === "failed" ? "You can try again with another payment method. " : ""}
          These pieces are no longer held for you, so check your bag or open them from the list above to check out
          again.
        </p>
      )}
      <div className="cluster gap-3">
        {unpaid ? (
          <Link href="/bag" className="btn btn-primary">
            Go to bag
            <ArrowRightIcon />
          </Link>
        ) : (
          status !== "pending" && (
            <Link href="/collections/new" className="btn btn-primary">
              Continue shopping
              <ArrowRightIcon />
            </Link>
          )
        )}
        <Link href="/account/orders" className="btn btn-ghost">
          All orders
        </Link>
      </div>
    </div>
  );
}
