// Database-level checks for stock writes: `npm run check:stock`.
//
// Exercises the real SQL in src/lib/inventory.ts and src/lib/orders.ts against
// TEST_DATABASE_URL, a throwaway Neon branch of the dev database (it needs the
// same migrations applied). It writes its own category, product, user and
// orders, and deletes them afterwards. It refuses to run against DATABASE_URL.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { config } from "dotenv";

config({ path: [".env.local", ".env"], quiet: true });

const testUrl = process.env.TEST_DATABASE_URL;
const mainUrl = process.env.DATABASE_URL;
if (!testUrl) {
  console.error("Set TEST_DATABASE_URL to a throwaway Neon branch (never the main database).");
  process.exit(1);
}
if (mainUrl && new URL(testUrl).host === new URL(mainUrl).host) {
  console.error("TEST_DATABASE_URL points at the same host as DATABASE_URL. Refusing to write test rows there.");
  process.exit(1);
}
// The app's db client reads DATABASE_URL, so point it at the test branch before importing it.
process.env.DATABASE_URL = testUrl;

let passed = 0;
async function check(name: string, fn: () => Promise<void>) {
  await fn();
  passed++;
  console.log(`  ok  ${name}`);
}

async function main() {
  const { eq, inArray, sql } = await import("drizzle-orm");
  const { db } = await import("@/db");
  const { categories, orders, products, user } = await import("@/db/schema");
  const { MAX_STOCK } = await import("@/lib/admin/validation");
  const { adjustStock, heldUnitsSubquery, setStock } = await import("@/lib/inventory");
  const { CHECKOUT_TTL_MS, releaseOrder, reserveOrder } = await import("@/lib/orders");

  const tag = `check-stock-${Date.now()}`;
  const [category] = await db.insert(categories).values({ slug: tag, name: tag }).returning({ id: categories.id });
  const [product] = await db
    .insert(products)
    .values({
      slug: tag,
      name: tag,
      categoryId: category.id,
      priceCents: 1000,
      imageUrl: "https://images.unsplash.com/photo-check-stock",
      description: tag,
      stock: 10,
    })
    .returning({ id: products.id });
  await db.insert(user).values({ id: tag, name: tag, email: `${tag}@example.invalid` });

  const id = product.id;
  const missingId = 2_000_000_000;
  const stockNow = async () =>
    (await db.select({ stock: products.stock }).from(products).where(eq(products.id, id)))[0].stock;
  const heldNow = async () => {
    const held = heldUnitsSubquery();
    const [row] = await db.select({ units: held.units }).from(held).where(eq(held.productId, id));
    return row?.units ?? 0;
  };
  const reserve = (quantity: number) => {
    const orderId = randomUUID();
    return reserveOrder({
      id: orderId,
      userId: tag,
      expiresAt: new Date(Date.now() + CHECKOUT_TTL_MS),
      lines: [{ productId: id, slug: tag, name: tag, imageUrl: "", unitPriceCents: 1000, quantity }],
    }).then((result) => ({ orderId, result }));
  };

  try {
    console.log(`check:stock on product ${id}`);

    await check("set with a stale expected figure changes nothing", async () => {
      assert.deepEqual(await setStock(id, 9, 20), { ok: false, reason: "changed", stock: 10 });
      assert.equal(await stockNow(), 10);
    });

    await check("set with the current figure applies", async () => {
      assert.deepEqual(await setStock(id, 10, 12), { ok: true, stock: 12 });
    });

    await check("adjust below 0 is refused and leaves stock alone", async () => {
      assert.deepEqual(await adjustStock(id, -13), { ok: false, reason: "out-of-range", stock: 12 });
      assert.equal(await stockNow(), 12);
    });

    await check("adjust above MAX_STOCK is refused", async () => {
      assert.deepEqual(await adjustStock(id, MAX_STOCK), { ok: false, reason: "out-of-range", stock: 12 });
    });

    await check("adjust to exactly 0, then back up", async () => {
      assert.deepEqual(await adjustStock(id, -12), { ok: true, stock: 0 });
      assert.deepEqual(await adjustStock(id, 10), { ok: true, stock: 10 });
    });

    await check("writes to a missing product report it", async () => {
      assert.deepEqual(await setStock(missingId, 0, 1), { ok: false, reason: "missing" });
      assert.deepEqual(await adjustStock(missingId, 1), { ok: false, reason: "missing" });
    });

    let first = "";
    await check("a reservation and an adjustment at the same moment both land", async () => {
      const [reserved, adjusted] = await Promise.all([reserve(2), adjustStock(id, 5)]);
      assert.equal(reserved.result, "reserved");
      assert.equal(adjusted.ok, true);
      assert.equal(await stockNow(), 10 - 2 + 5);
      first = reserved.orderId;
    });

    await check("held counts the open checkout's units", async () => {
      assert.equal(await heldNow(), 2);
    });

    await check("a reservation over available stock is refused whole", async () => {
      const { result } = await reserve(14);
      assert.equal(result, "insufficient-stock");
      assert.equal(await stockNow(), 13);
      assert.equal(await heldNow(), 2);
    });

    await check("releasing an order twice returns its stock once", async () => {
      assert.equal((await releaseOrder(first, "expired")).stockChanged, true);
      assert.equal((await releaseOrder(first, "expired")).stockChanged, false);
      assert.equal(await stockNow(), 15);
      assert.equal(await heldNow(), 0);
    });

    await check("a set based on a figure from before a release is refused", async () => {
      const { orderId, result } = await reserve(3);
      assert.equal(result, "reserved");
      const seen = await stockNow(); // 12, with 3 held
      await releaseOrder(orderId, "expired");
      assert.deepEqual(await setStock(id, seen, 20), { ok: false, reason: "changed", stock: 15 });
      assert.deepEqual(await setStock(id, 15, 20), { ok: true, stock: 20 });
    });

    await check("the stock CHECK still rejects a direct negative write", async () => {
      await assert.rejects(db.update(products).set({ stock: sql`-1` }).where(eq(products.id, id)));
      assert.equal(await stockNow(), 20);
    });

    console.log(`${passed} checks passed`);
  } finally {
    const ids = (await db.select({ id: orders.id }).from(orders).where(eq(orders.userId, tag))).map((o) => o.id);
    if (ids.length) await db.delete(orders).where(inArray(orders.id, ids)); // order_items cascade
    await db.delete(products).where(eq(products.id, id));
    await db.delete(categories).where(eq(categories.id, category.id));
    await db.delete(user).where(eq(user.id, tag));
  }
}

main().catch((error) => {
  console.error(`\nFAILED after ${passed} passing checks:`, error);
  process.exit(1);
});
