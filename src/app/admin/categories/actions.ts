"use server";

import { and, count, eq, ne, sql } from "drizzle-orm";
import { refresh, updateTag } from "next/cache";
import type { z } from "zod";
import { db } from "@/db";
import { isConstraintError } from "@/db/errors";
import { categories, products } from "@/db/schema";
import {
  createCategorySchema,
  deleteCategorySchema,
  fieldErrors,
  RESERVED_CATEGORY_SLUGS,
  renameCategorySchema,
  slugify,
  type CategoryField,
  type FieldErrors,
} from "@/lib/admin/validation";
import { requireAdmin } from "@/lib/auth/session";
import { PRODUCTS_TAG } from "@/lib/products";

// Admin category writes. Like the product actions, each one checks the admin
// role first and validates every field server-side; the DB UNIQUE and FK
// constraints back that up. Categories are read by the storefront's cached
// `'use cache'` functions (nav, /collections/[slug], product cards), which are
// tagged PRODUCTS_TAG, so every successful write calls updateTag(PRODUCTS_TAG).
// A category's slug is fixed after creation: /collections/<slug> links and
// the admin product filters refer to it. Only the name can change.

export type CategoryFormState = {
  status: "idle" | "ok" | "error";
  message: string;
  fieldErrors: FieldErrors<CategoryField>;
  /** What was submitted, so the form keeps the admin's input after an error. */
  values?: Record<string, string>;
};

/** The named fields as strings; anything that isn't text (a file) reads as "". */
function readFields(formData: FormData, names: readonly string[]): Record<string, string> {
  return Object.fromEntries(
    names.map((name) => {
      const value = formData.get(name);
      return [name, typeof value === "string" ? value : ""];
    }),
  );
}

function fail(
  fieldErrors: FieldErrors<CategoryField>,
  values: Record<string, string>,
  message = "Check the highlighted fields.",
): CategoryFormState {
  return { status: "error", message, fieldErrors, values };
}

function invalid(error: z.ZodError, values: Record<string, string>): CategoryFormState {
  return fail(fieldErrors<CategoryField>(error), values);
}

/**
 * Whether another category already has this name, ignoring case. Names aren't
 * UNIQUE in the schema, so this is a courtesy check (two "Shoes" links in the
 * nav would confuse shoppers), not an invariant.
 */
async function nameTaken(name: string, exceptId?: number): Promise<boolean> {
  const [row] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(
      and(
        eq(sql`lower(${categories.name})`, name.toLowerCase()),
        exceptId === undefined ? undefined : ne(categories.id, exceptId),
      ),
    )
    .limit(1);
  return Boolean(row);
}

export async function createCategory(_prev: CategoryFormState, formData: FormData): Promise<CategoryFormState> {
  await requireAdmin();

  const values = readFields(formData, ["name", "slug"]);
  const parsed = createCategorySchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  const { name } = parsed.data;
  const slug = parsed.data.slug || slugify(name).slice(0, 60).replace(/-+$/, "");
  if (!slug) {
    return fail({ slug: "Enter a slug: the name has no letters or numbers to make one from." }, values);
  }
  if (RESERVED_CATEGORY_SLUGS.has(slug)) {
    return fail({ slug: `"${slug}" is reserved by the store. Choose a different slug.` }, values);
  }
  if (await nameTaken(name)) {
    return fail({ name: "Another category already has this name." }, values);
  }

  try {
    await db.insert(categories).values({ name, slug });
  } catch (error) {
    if (!isConstraintError(error, "categories_slug_unique")) throw error;
    return fail(
      {
        slug: parsed.data.slug
          ? "Another category already uses this slug. Choose a different one."
          : `Another category already uses the slug "${slug}". Enter a different slug.`,
      },
      values,
    );
  }

  updateTag(PRODUCTS_TAG);
  // Empty values: the create form clears for the next category.
  return { status: "ok", message: `Created ${name}.`, fieldErrors: {}, values: { name: "", slug: "" } };
}

/** Changes a category's display name. The slug never changes. */
export async function renameCategory(_prev: CategoryFormState, formData: FormData): Promise<CategoryFormState> {
  await requireAdmin();

  const values = readFields(formData, ["id", "name"]);
  const parsed = renameCategorySchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);

  const { id, name } = parsed.data;
  if (await nameTaken(name, id)) {
    return fail({ name: "Another category already has this name." }, values);
  }

  const updated = await db
    .update(categories)
    .set({ name })
    .where(eq(categories.id, id))
    .returning({ id: categories.id });
  if (updated.length === 0) {
    refresh(); // Drop the stale row from the list.
    return fail({}, values, "This category no longer exists.");
  }

  updateTag(PRODUCTS_TAG);
  return { status: "ok", message: "Renamed.", fieldErrors: {}, values: { ...values, name } };
}

/**
 * Deletes a category that holds no products. `products.categoryId` is
 * ON DELETE RESTRICT, so the database refuses if a product still points at it,
 * including one created after this page loaded. That's the real guard; the
 * disabled button in the UI is only a hint.
 */
export async function deleteCategory(_prev: CategoryFormState, formData: FormData): Promise<CategoryFormState> {
  await requireAdmin();

  const values = readFields(formData, ["id"]);
  const parsed = deleteCategorySchema.safeParse(values);
  if (!parsed.success) return fail({}, values, "Something went wrong. Reload and try again.");
  const { id } = parsed.data;

  let deleted: { id: number }[];
  try {
    deleted = await db.delete(categories).where(eq(categories.id, id)).returning({ id: categories.id });
  } catch (error) {
    if (!isConstraintError(error, "products_category_id_categories_id_fk")) throw error;
    const [{ n }] = await db.select({ n: count() }).from(products).where(eq(products.categoryId, id));
    refresh(); // Show the current product count.
    if (n === 0) return fail({}, values, "Its products were being moved. Try again.");
    return fail(
      {},
      values,
      `It still has ${n} ${n === 1 ? "product" : "products"}. Move ${n === 1 ? "it" : "them"} to another category first.`,
    );
  }

  if (deleted.length === 0) {
    refresh(); // Drop the stale row from the list.
    return fail({}, values, "This category was already deleted.");
  }

  updateTag(PRODUCTS_TAG);
  return { status: "ok", message: "Deleted.", fieldErrors: {}, values };
}
