import { relations, sql } from "drizzle-orm";
import { check, index, integer, pgEnum, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const productBadge = pgEnum("product_badge", ["New", "Sale", "Limited"]);

export const categories = pgTable("categories", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  /** URL segment, e.g. "outerwear" → /collections/outerwear. */
  slug: text().notNull().unique(),
  name: text().notNull(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export const products = pgTable(
  "products",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    slug: text().notNull().unique(),
    name: text().notNull(),
    categoryId: integer()
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    /** Integer minor units (USD cents). */
    priceCents: integer().notNull(),
    /** Original price when on sale; null otherwise. */
    compareAtPriceCents: integer(),
    /** Number of colourways, for display only — not variants. */
    colors: integer().notNull().default(1),
    badge: productBadge(),
    imageUrl: text().notNull(),
    description: text().notNull(),
    details: text().array().notNull().default(sql`'{}'::text[]`),
    /** Units available across all sizes and colours; 0 means sold out. */
    stock: integer().notNull().default(0),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("products_category_id_idx").on(t.categoryId),
    index("products_created_at_idx").on(t.createdAt),
    check("products_price_nonneg", sql`${t.priceCents} >= 0`),
    check(
      "products_compare_at_gt_price",
      sql`${t.compareAtPriceCents} IS NULL OR ${t.compareAtPriceCents} > ${t.priceCents}`,
    ),
    check("products_stock_nonneg", sql`${t.stock} >= 0`),
    check("products_colors_pos", sql`${t.colors} >= 1`),
  ],
);

export const categoriesRelations = relations(categories, ({ many }) => ({
  products: many(products),
}));

export const productsRelations = relations(products, ({ one }) => ({
  category: one(categories, { fields: [products.categoryId], references: [categories.id] }),
}));
