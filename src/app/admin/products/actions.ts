"use server";

import { eq } from "drizzle-orm";
import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import type { z } from "zod";
import { db } from "@/db";
import { isConstraintError } from "@/db/errors";
import { products } from "@/db/schema";
import {
  createProductSchema,
  fieldErrors,
  slugify,
  updateProductSchema,
  updateStockSchema,
  type FieldErrors,
  type ProductField,
} from "@/lib/admin/validation";
import { requireAdmin } from "@/lib/auth/session";
import { setStock } from "@/lib/inventory";
import { PRODUCTS_TAG } from "@/lib/products";

// Admin product writes. Server Actions are public POST endpoints whatever UI
// renders them, so each one checks the admin role first, then validates every
// field server-side. Forms send ids plus the admin's changes. Nothing else is
// trusted, and the DB CHECK/UNIQUE/FK constraints back the validation up.
// Every successful write calls updateTag(PRODUCTS_TAG) so the storefront's
// cached catalog reads (and this page's re-render) see it immediately.

export type ProductFormState = {
  status: "idle" | "ok" | "error";
  message: string;
  fieldErrors: FieldErrors<ProductField>;
  /** What was submitted, so the form keeps the admin's input after an error. */
  values?: Record<string, string>;
};

export type StockFormState = { status: "idle" | "ok" | "error"; message: string };

const DETAIL_FIELDS = [
  "name",
  "categoryId",
  "priceCents",
  "compareAtPriceCents",
  "colors",
  "badge",
  "imageUrl",
  "description",
  "details",
] as const;

/** The named fields as strings; anything that isn't text (a file) reads as "". */
function readFields(formData: FormData, names: readonly string[]): Record<string, string> {
  return Object.fromEntries(
    names.map((name) => {
      const value = formData.get(name);
      return [name, typeof value === "string" ? value : ""];
    }),
  );
}

function invalid(error: z.ZodError, values: Record<string, string>): ProductFormState {
  return {
    status: "error",
    message: "Check the highlighted fields.",
    fieldErrors: fieldErrors<ProductField>(error),
    values,
  };
}

/** Constraint violations the admin can fix, mapped to the field they concern. */
function constraintErrors(error: unknown): FieldErrors<ProductField> | null {
  if (isConstraintError(error, "products_slug_unique")) {
    return { slug: "Another product already uses this slug. Choose a different one." };
  }
  if (isConstraintError(error, "products_category_id_categories_id_fk")) {
    return { categoryId: "That category no longer exists. Choose another." };
  }
  if (isConstraintError(error, "products_compare_at_gt_price")) {
    return { compareAtPriceCents: "The original price must be higher than the price." };
  }
  return null;
}

export async function createProduct(_prev: ProductFormState, formData: FormData): Promise<ProductFormState> {
  await requireAdmin();

  const values = readFields(formData, [...DETAIL_FIELDS, "slug", "stock"]);
  const parsed = createProductSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  const { slug: requestedSlug, ...data } = parsed.data;
  const slug = requestedSlug || slugify(data.name);
  if (!slug) {
    return {
      status: "error",
      message: "Check the highlighted fields.",
      fieldErrors: { slug: "Enter a slug: the name has no letters or numbers to make one from." },
      values,
    };
  }

  let id: number;
  try {
    const [row] = await db
      .insert(products)
      .values({ ...data, slug })
      .returning({ id: products.id });
    id = row.id;
  } catch (error) {
    const errors = constraintErrors(error);
    if (!errors) throw error;
    return { status: "error", message: "Check the highlighted fields.", fieldErrors: errors, values };
  }

  updateTag(PRODUCTS_TAG);
  redirect(`/admin/products/${id}?created=1`);
}

/** Saves the product's details, category and prices. Slug and stock are never touched here. */
export async function updateProduct(_prev: ProductFormState, formData: FormData): Promise<ProductFormState> {
  await requireAdmin();

  const values = readFields(formData, [...DETAIL_FIELDS, "id"]);
  const parsed = updateProductSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  const { id, ...data } = parsed.data;
  let updated: { id: number }[];
  try {
    updated = await db.update(products).set(data).where(eq(products.id, id)).returning({ id: products.id });
  } catch (error) {
    const errors = constraintErrors(error);
    if (!errors) throw error;
    return { status: "error", message: "Check the highlighted fields.", fieldErrors: errors, values };
  }
  if (updated.length === 0) {
    return { status: "error", message: "This product no longer exists.", fieldErrors: {}, values };
  }

  updateTag(PRODUCTS_TAG);
  return { status: "ok", message: "Changes saved.", fieldErrors: {}, values };
}

/**
 * Sets a product's stock, which is also its availability: 0 is sold out.
 * Compare-and-set on the stock the admin saw (setStock in src/lib/inventory.ts).
 * Checkout reserves and returns stock with relative updates, so a blind write
 * from a stale page could erase a reservation (or a release) that happened
 * since it loaded.
 */
export async function updateStock(_prev: StockFormState, formData: FormData): Promise<StockFormState> {
  await requireAdmin();

  const parsed = updateStockSchema.safeParse(readFields(formData, ["id", "expected", "stock"]));
  if (!parsed.success) {
    return { status: "error", message: fieldErrors(parsed.error).stock ?? "Something went wrong. Reload and try again." };
  }
  const { id, expected, stock } = parsed.data;
  if (stock === expected) return { status: "idle", message: "" };

  const result = await setStock(id, expected, stock);
  if (!result.ok) {
    refresh(); // Re-render with the current figure, so the next save compares against it.
    return {
      status: "error",
      message:
        result.reason === "missing"
          ? "This product no longer exists."
          : `Stock changed to ${result.stock} since this page loaded (an order may have reserved some). Check the new figure and try again.`,
    };
  }

  updateTag(PRODUCTS_TAG);
  return { status: "ok", message: stock === 0 ? "Saved. Now shown as sold out." : `Saved. ${stock} available.` };
}
