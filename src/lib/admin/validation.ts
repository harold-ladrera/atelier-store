// Server-side validation for admin catalog forms. FormData is untrusted even
// from an admin: every field is parsed here before it reaches the database,
// and the DB CHECK constraints in src/db/schema/catalog.ts back these rules up.
import { z } from "zod";
import { orderStatuses, productBadge } from "@/db/schema";

/** Highest price an admin can set: $999,999.99 (Stripe's per-charge limit for USD). */
export const MAX_PRICE_CENTS = 99_999_999;
export const MAX_STOCK = 100_000;

const PRICE_PATTERN = /^\d{1,6}(\.\d{1,2})?$/;

/** "19.99" → 1999, "2450" → 245000. String arithmetic, so no float rounding. Null if malformed. */
export function parsePriceToCents(input: string): number | null {
  const value = input.trim().replace(/^\$/, "").replace(/,/g, "");
  if (!PRICE_PATTERN.test(value)) return null;
  const [dollars, fraction = ""] = value.split(".");
  return Number(dollars) * 100 + Number(fraction.padEnd(2, "0"));
}

/** 1999 → "19.99", 245000 → "2450": the inverse of parsePriceToCents, for form defaults. */
export function centsToInput(cents: number): string {
  const dollars = Math.floor(cents / 100);
  const rest = cents % 100;
  return rest === 0 ? String(dollars) : `${dollars}.${String(rest).padStart(2, "0")}`;
}

/** Lower-case words joined by single hyphens: the /products/[slug] segment. */
export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** "Wool Overcoat — Navy" → "wool-overcoat-navy". */
export function slugify(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100)
    .replace(/-+$/, "");
}

/** Only hosts next/image is configured for (next.config.ts remotePatterns). */
function isAllowedImageUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "images.unsplash.com" && url.pathname.startsWith("/photo-");
  } catch {
    return false;
  }
}

/** A whole number from a form field. Empty input is an error, not 0. */
const wholeNumber = (label: string, min: number, max: number) =>
  z
    .string({ error: `Enter ${label}.` })
    .trim()
    .min(1, `Enter ${label}.`)
    .regex(/^\d+$/, `Enter ${label} as a whole number.`)
    .transform(Number)
    .pipe(z.number().min(min, `Use ${min} or more.`).max(max, `Use ${max.toLocaleString("en-US")} or fewer.`));

const price = (label: string) =>
  z
    .string({ error: `Enter ${label}.` })
    .trim()
    .min(1, `Enter ${label}.`)
    .transform((v, ctx) => {
      const cents = parsePriceToCents(v);
      if (cents === null) {
        ctx.addIssue({ code: "custom", message: "Use dollars and cents, like 245 or 19.99." });
        return z.NEVER;
      }
      return cents;
    })
    .pipe(z.number().max(MAX_PRICE_CENTS, "Use $999,999.99 or less."));

export const productId = z.coerce.number().int().positive();

/** Fields an admin can edit on an existing product. Slug and stock are not among them. */
const productDetails = z
  .object({
    name: z.string().trim().min(1, "Enter a name.").max(120, "Use 120 characters or fewer."),
    categoryId: z.coerce.number({ error: "Choose a category." }).int().positive("Choose a category."),
    priceCents: price("a price"),
    // Blank means "not on sale".
    compareAtPriceCents: z
      .string()
      .trim()
      .transform((v) => (v === "" ? undefined : v))
      .pipe(price("an original price").optional())
      .transform((v) => v ?? null),
    colors: wholeNumber("the number of colours", 1, 99),
    badge: z
      .enum(["", ...productBadge.enumValues], { error: "Choose a badge." })
      .transform((v) => (v === "" ? null : v)),
    imageUrl: z
      .string()
      .trim()
      .min(1, "Enter an image URL.")
      .max(2000, "Use 2,000 characters or fewer.")
      .refine(isAllowedImageUrl, "Use an Unsplash photo URL (https://images.unsplash.com/photo-…)."),
    description: z.string().trim().min(1, "Enter a description.").max(2000, "Use 2,000 characters or fewer."),
    // One detail per line; blank lines are ignored.
    details: z
      .string()
      .transform((v) =>
        v
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean),
      )
      .pipe(
        z
          .array(z.string().max(200, "Keep each detail to 200 characters or fewer."))
          .max(20, "Use 20 details or fewer."),
      ),
  })
  .superRefine((p, ctx) => {
    if (p.compareAtPriceCents !== null && p.compareAtPriceCents <= p.priceCents) {
      ctx.addIssue({
        code: "custom",
        path: ["compareAtPriceCents"],
        message: "The original price must be higher than the price. Leave it blank if the piece isn't on sale.",
      });
    }
  });

export const updateProductSchema = productDetails.and(z.object({ id: productId }));

export const createProductSchema = productDetails.and(
  z.object({
    // Blank: derived from the name. Fixed after creation, since URLs, bags and
    // order history refer to it.
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .max(100, "Use 100 characters or fewer.")
      .refine((v) => v === "" || SLUG_PATTERN.test(v), "Use lower-case letters, numbers and single hyphens."),
    stock: wholeNumber("the stock", 0, MAX_STOCK),
  }),
);

export const updateStockSchema = z.object({
  id: productId,
  /** The stock the admin saw; the update only applies if it's still current. */
  expected: z.coerce.number().int().min(0),
  stock: wholeNumber("the stock", 0, MAX_STOCK),
});

/** A signed change like "+12", "-2" or "12". "−" (U+2212) is accepted as minus. */
export const adjustStockSchema = z.object({
  id: productId,
  delta: z
    .string({ error: "Enter how many to add or remove." })
    .trim()
    .transform((v) => v.replace(/−/g, "-").replace(/\s+/g, ""))
    .pipe(
      z
        .string()
        .min(1, "Enter how many to add or remove.")
        .regex(/^[+-]?\d{1,6}$/, "Enter a whole number, like +12 or -2."),
    )
    .transform(Number)
    .pipe(
      z
        .number()
        .refine((n) => n !== 0, "Enter a change other than 0.")
        .refine((n) => Math.abs(n) <= MAX_STOCK, `Change stock by ${MAX_STOCK.toLocaleString("en-US")} or fewer.`),
    ),
});

/**
 * Slugs a category can't take because a static route already owns the
 * /collections/<slug> segment (src/app/collections/new).
 */
export const RESERVED_CATEGORY_SLUGS = new Set(["new"]);

const categoryName = z
  .string({ error: "Enter a name." })
  // Collapse runs of whitespace, so "Outer   wear" can't sit beside "Outer wear".
  .transform((v) => v.trim().replace(/\s+/g, " "))
  .pipe(z.string().min(1, "Enter a name.").max(60, "Use 60 characters or fewer."));

export const categoryId = z.coerce.number().int().positive();

export const createCategorySchema = z.object({
  name: categoryName,
  // Blank: derived from the name. Fixed after creation, since /collections/<slug>
  // links and the product filters refer to it.
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .max(60, "Use 60 characters or fewer.")
    .refine((v) => v === "" || SLUG_PATTERN.test(v), "Use lower-case letters, numbers and single hyphens."),
});

export const renameCategorySchema = z.object({ id: categoryId, name: categoryName });

export const deleteCategorySchema = z.object({ id: categoryId });

export type CategoryField = "name" | "slug";

export type ProductField =
  | "name"
  | "slug"
  | "categoryId"
  | "priceCents"
  | "compareAtPriceCents"
  | "colors"
  | "badge"
  | "imageUrl"
  | "description"
  | "details"
  | "stock";

export type FieldErrors<F extends string = string> = Partial<Record<F, string>>;

/** First message per field, keyed by the schema path. */
export function fieldErrors<F extends string>(error: z.ZodError): FieldErrors<F> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out as FieldErrors<F>;
}

/** Product list filters from the URL; anything unrecognised is ignored. */
export const productFiltersSchema = z.object({
  category: z
    .string()
    .regex(SLUG_PATTERN)
    .optional()
    .catch(undefined),
  stock: z.enum(["low", "out"]).optional().catch(undefined),
});
export type ProductFilters = z.infer<typeof productFiltersSchema>;

export const ORDERS_PAGE_SIZE = 50;

/**
 * /admin/orders query string. Anything malformed falls back to "no filter" or
 * page 1 rather than erroring, like productFiltersSchema.
 *   status – one order_status value
 *   q      – order number (uuid prefix), customer email or name
 *   page   – 1-based
 */
export const orderFiltersSchema = z.object({
  status: z.enum(orderStatuses).optional().catch(undefined),
  q: z
    .string()
    .trim()
    .max(100)
    .transform((v) => v || undefined)
    .optional()
    .catch(undefined),
  page: z.coerce.number().int().min(1).max(100_000).catch(1),
});
export type OrderFilters = z.infer<typeof orderFiltersSchema>;
