// Idempotent catalog seed: `npm run db:seed`. Upserts on slug, so it is safe
// to re-run. Stock is only set when a product is first inserted. Uses relative imports and its own client (like drizzle.config.ts)
// so it doesn't need the app's full env (e.g. BETTER_AUTH_SECRET).
import { neon } from "@neondatabase/serverless";
import { config } from "dotenv";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "../schema";
import { categories, products } from "../schema";
import { categoryData, productData } from "./data";

config({ path: [".env.local", ".env"], quiet: true });

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set");
}

const db = drizzle({ client: neon(process.env.DATABASE_URL), schema, casing: "snake_case" });

async function main() {
  const insertedCategories = await db
    .insert(categories)
    .values([...categoryData])
    .onConflictDoUpdate({ target: categories.slug, set: { name: sql`excluded.name` } })
    .returning({ id: categories.id, slug: categories.slug });

  const categoryId = new Map(insertedCategories.map((c) => [c.slug, c.id]));

  // Newest first in data.ts → one minute apart, counting back from now.
  const now = Date.now();
  const rows = productData.map((p, i) => {
    const id = categoryId.get(p.category);
    if (id === undefined) throw new Error(`Unknown category "${p.category}" for ${p.slug}`);
    return {
      slug: p.slug,
      name: p.name,
      categoryId: id,
      priceCents: p.priceCents,
      compareAtPriceCents: p.compareAtPriceCents ?? null,
      colors: p.colors,
      badge: p.badge ?? null,
      imageUrl: p.imageUrl,
      description: p.description,
      details: p.details,
      stock: p.stock,
      createdAt: new Date(now - i * 60_000),
    };
  });

  await db
    .insert(products)
    .values(rows)
    .onConflictDoUpdate({
      target: products.slug,
      set: {
        name: sql`excluded.name`,
        categoryId: sql`excluded.category_id`,
        priceCents: sql`excluded.price_cents`,
        compareAtPriceCents: sql`excluded.compare_at_price_cents`,
        colors: sql`excluded.colors`,
        badge: sql`excluded.badge`,
        imageUrl: sql`excluded.image_url`,
        description: sql`excluded.description`,
        details: sql`excluded.details`,
        // No `stock`: it's only set on insert. On a live database it's managed
        // by admins and checkout reservations, and re-seeding mustn't reset it.
        createdAt: sql`excluded.created_at`,
        updatedAt: sql`now()`,
      },
    });

  const [{ count: productCount }] = await db.select({ count: sql<number>`count(*)::int` }).from(products);
  const [{ count: categoryCount }] = await db.select({ count: sql<number>`count(*)::int` }).from(categories);
  console.log(`Seeded: ${categoryCount} categories, ${productCount} products`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
