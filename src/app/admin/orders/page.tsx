import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { OrderStatus, adminStatusLabel, orderNumber } from "@/components/order-status";
import { orderStatuses } from "@/db/schema";
import { getAdminOrders } from "@/lib/admin/orders";
import { ORDERS_PAGE_SIZE, orderFiltersSchema, type OrderFilters } from "@/lib/admin/validation";
import { requireAdmin } from "@/lib/auth/session";
import { formatPrice } from "@/lib/catalog";
import { AdminPageHeader } from "../admin-page-header";
import { AdminSkeleton } from "../admin-skeleton";

export const metadata: Metadata = {
  title: "Orders — Atelier admin",
  robots: { index: false, follow: false },
};

export default function AdminOrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  return (
    <div className="stack gap-10">
      <AdminPageHeader title="Orders">Orders from every customer, newest first.</AdminPageHeader>
      <Suspense fallback={<AdminSkeleton heading={false} />}>
        <OrderList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const placedAt = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" });

/** The list URL for a set of filters, leaving out defaults so URLs stay short. */
function listHref({ status, q, page }: OrderFilters) {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (q) params.set("q", q);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/admin/orders?${query}` : "/admin/orders";
}

// Checks the role itself: the layout gate doesn't re-run on client navigation.
async function OrderList({ searchParams }: Pick<PageProps<"/admin/orders">, "searchParams">) {
  await requireAdmin();
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  const filters = orderFiltersSchema.parse({ status: one(params.status), q: one(params.q), page: one(params.page) });
  const { rows, total, statusCounts, pageCount } = await getAdminOrders(filters);
  const filtered = Boolean(filters.status || filters.q);
  const allCount = Object.values(statusCounts).reduce((a, b) => a + b, 0);
  const first = (filters.page - 1) * ORDERS_PAGE_SIZE + 1;

  return (
    <div className="stack gap-6">
      {/* A plain GET form, so filtering works before hydration and the URL is shareable. */}
      <form method="get" className="flex flex-wrap items-end gap-4" aria-label="Filter orders">
        <div className="stack gap-2">
          <label htmlFor="filter-q" className="label">
            Search
          </label>
          <input
            id="filter-q"
            name="q"
            type="search"
            defaultValue={filters.q ?? ""}
            placeholder="Order no., email or name"
            className="field w-64 max-w-full"
          />
        </div>
        <div className="stack gap-2">
          <label htmlFor="filter-status" className="label">
            Status
          </label>
          <select id="filter-status" name="status" defaultValue={filters.status ?? ""} className="field w-56">
            <option value="">All statuses ({allCount})</option>
            {orderStatuses.map((s) => (
              <option key={s} value={s}>
                {adminStatusLabel[s]} ({statusCounts[s] ?? 0})
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn btn-secondary">
          Apply
        </button>
        {filtered && (
          <Link href="/admin/orders" className="btn btn-ghost self-center">
            Clear
          </Link>
        )}
      </form>

      <div className="stack gap-1 text-sm text-ink-muted">
        <p role="status">
          {total === 0
            ? "No orders"
            : total <= ORDERS_PAGE_SIZE
              ? `${total} ${total === 1 ? "order" : "orders"}`
              : `${first}–${first + rows.length - 1} of ${total} orders`}
          {filtered && total > 0 && " match these filters"}
        </p>
        <p>
          Status changes only when Stripe confirms a payment. Unpaid checkouts expire on their own and return their
          stock; refunds are made in the Stripe Dashboard.
        </p>
      </div>

      {rows.length === 0 ? (
        <p className="divider pt-6 text-ink-muted">
          {filtered
            ? "No orders match these filters."
            : filters.page > 1
              ? "There are no orders on this page."
              : "No orders yet."}
        </p>
      ) : (
        // Scrolls sideways on narrow screens instead of squeezing the columns.
        <div className="-mx-gutter overflow-x-auto px-gutter lg:mx-0 lg:px-0">
          <table className="w-full min-w-[52rem] border-b border-line text-left text-sm">
            <caption className="sr-only">Orders</caption>
            <thead>
              <tr className="eyebrow">
                <th scope="col" className="pb-3 font-medium">
                  Order
                </th>
                <th scope="col" className="pb-3 font-medium">
                  Customer
                </th>
                <th scope="col" className="pb-3 font-medium">
                  Items
                </th>
                <th scope="col" className="pb-3 font-medium">
                  Status
                </th>
                <th scope="col" className="pb-3 text-right font-medium">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id} className="divider align-top">
                  <td className="py-4 pr-4">
                    <div className="stack gap-1">
                      <Link href={`/admin/orders/${o.id}`} className="link-reveal self-start font-medium">
                        {orderNumber(o.id)}
                      </Link>
                      <span className="text-2xs text-ink-muted">{placedAt.format(o.createdAt)}</span>
                    </div>
                  </td>
                  <td className="py-4 pr-4">
                    <div className="stack min-w-0 gap-1">
                      <span className="break-all">{o.customerEmail}</span>
                      <span className="text-2xs text-ink-muted">
                        {o.customerName}
                        {o.checkoutEmail && o.checkoutEmail !== o.customerEmail && ` · paid as ${o.checkoutEmail}`}
                      </span>
                    </div>
                  </td>
                  <td className="max-w-64 py-4 pr-4">
                    <div className="stack gap-1">
                      <span>
                        {o.units} {o.units === 1 ? "item" : "items"}
                      </span>
                      <span className="truncate text-2xs text-ink-muted" title={o.products}>
                        {o.products}
                      </span>
                    </div>
                  </td>
                  <td className="py-4 pr-4">
                    <OrderStatus status={o.status} label={adminStatusLabel[o.status]} />
                  </td>
                  <td className="price py-4 text-right">{formatPrice(o.totalCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pageCount > 1 && (
        <nav aria-label="Order pages" className="flex items-center justify-between gap-4 text-sm">
          {filters.page > 1 ? (
            <Link href={listHref({ ...filters, page: Math.min(filters.page - 1, pageCount) })} className="btn btn-ghost">
              Newer
            </Link>
          ) : (
            <span />
          )}
          <span className="text-ink-muted">
            Page {Math.min(filters.page, pageCount)} of {pageCount}
          </span>
          {filters.page < pageCount ? (
            <Link href={listHref({ ...filters, page: filters.page + 1 })} className="btn btn-ghost">
              Older
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
