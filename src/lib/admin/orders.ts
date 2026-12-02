// Order reads for the admin area: every customer's orders, uncached and
// straight from the database, like the other src/lib/admin modules.
//
// Read-only by design. Payment state changes only through the Stripe webhook
// (applyCheckoutSessionEvent in src/lib/orders.ts), and refunds are made in the
// Stripe Dashboard. Every export checks the admin role itself
// (`npm run check:admin` enforces this).
import { and, count, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { orderItems, orders, user, type OrderStatus } from "@/db/schema";
import { requireAdmin } from "@/lib/auth/session";
import { isOrderId } from "@/lib/orders";
import { ORDERS_PAGE_SIZE, type OrderFilters } from "./validation";

/** `%`, `_` and `\` are LIKE wildcards; match them literally. */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, (c) => `\\${c}`);

/**
 * The search box: an order number (any prefix of the uuid, as shown in the UI
 * and on the customer's order page), or part of the account email or name, the
 * email given at Checkout, or the shipping name.
 */
function searchCondition(q: string | undefined): SQL | undefined {
  if (!q) return undefined;
  const text = `%${escapeLike(q)}%`;
  const looksLikeOrderNumber = /^[0-9a-f-]{4,36}$/i.test(q);
  return or(
    looksLikeOrderNumber ? ilike(sql`${orders.id}::text`, `${escapeLike(q.toLowerCase())}%`) : undefined,
    ilike(user.email, text),
    ilike(user.name, text),
    ilike(orders.email, text),
    ilike(orders.shippingName, text),
  );
}

/**
 * One page of orders from every customer, newest first, with the total number
 * of matches for pagination and how many matches each status has.
 */
export async function getAdminOrders(filters: OrderFilters) {
  await requireAdmin();

  const search = searchCondition(filters.q);
  const where = and(filters.status ? eq(orders.status, filters.status) : undefined, search);
  const offset = (filters.page - 1) * ORDERS_PAGE_SIZE;

  const [rows, [{ total }], byStatus] = await Promise.all([
    db
      .select({
        id: orders.id,
        status: orders.status,
        totalCents: orders.totalCents,
        createdAt: orders.createdAt,
        customerName: user.name,
        customerEmail: user.email,
        checkoutEmail: orders.email,
        units: sql<number>`(SELECT coalesce(sum(${orderItems.quantity}), 0)::int FROM ${orderItems} WHERE ${orderItems.orderId} = ${orders.id})`,
        products: sql<string>`(SELECT coalesce(string_agg(${orderItems.productName}, ', ' ORDER BY ${orderItems.id}), '') FROM ${orderItems} WHERE ${orderItems.orderId} = ${orders.id})`,
      })
      .from(orders)
      .innerJoin(user, eq(orders.userId, user.id))
      .where(where)
      .orderBy(desc(orders.createdAt), desc(orders.id))
      .limit(ORDERS_PAGE_SIZE)
      .offset(offset),
    db.select({ total: count() }).from(orders).innerJoin(user, eq(orders.userId, user.id)).where(where),
    // Counts ignore the status filter (but respect the search), so the filter can show them all.
    db
      .select({ status: orders.status, n: count() })
      .from(orders)
      .innerJoin(user, eq(orders.userId, user.id))
      .where(search)
      .groupBy(orders.status),
  ]);

  const statusCounts = Object.fromEntries(byStatus.map((r) => [r.status, r.n])) as Partial<Record<OrderStatus, number>>;
  return { rows, total, statusCounts, pageCount: Math.max(1, Math.ceil(total / ORDERS_PAGE_SIZE)) };
}

export type AdminOrderRow = Awaited<ReturnType<typeof getAdminOrders>>["rows"][number];

/** One order with its lines and the account that placed it, or null. */
export async function getAdminOrder(id: string) {
  await requireAdmin();

  if (!isOrderId(id)) return null;
  const order = await db.query.orders.findFirst({
    where: eq(orders.id, id),
    with: {
      items: { orderBy: [orderItems.id] },
      user: { columns: { id: true, name: true, email: true, createdAt: true } },
    },
  });
  return order ?? null;
}

/** How many orders the account has placed, by status, for the order page's customer panel. */
export async function getAdminCustomerOrderCounts(userId: string) {
  await requireAdmin();

  const rows = await db
    .select({ status: orders.status, n: count() })
    .from(orders)
    .where(eq(orders.userId, userId))
    .groupBy(orders.status);
  return Object.fromEntries(rows.map((r) => [r.status, r.n])) as Partial<Record<OrderStatus, number>>;
}
