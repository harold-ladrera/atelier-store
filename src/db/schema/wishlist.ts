// Pieces a signed-in customer has saved. Only ids are stored: names, prices and
// stock always come from the catalog. See _plans/wishlist-plan.md.
import { relations } from "drizzle-orm";
import { index, integer, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "./auth";
import { products } from "./catalog";

export const wishlistItems = pgTable(
  "wishlist_items",
  {
    /** Personal data: removed with the account. */
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    productId: integer()
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ name: "wishlist_items_pk", columns: [t.userId, t.productId] }),
    index("wishlist_items_user_id_created_at_idx").on(t.userId, t.createdAt.desc()),
  ],
);

export const wishlistItemsRelations = relations(wishlistItems, ({ one }) => ({
  user: one(user, { fields: [wishlistItems.userId], references: [user.id] }),
  product: one(products, { fields: [wishlistItems.productId], references: [products.id] }),
}));
