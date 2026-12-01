"use server";

import { refresh, updateTag } from "next/cache";
import { adjustStockSchema, fieldErrors, MAX_STOCK } from "@/lib/admin/validation";
import { requireAdmin } from "@/lib/auth/session";
import { adjustStock as applyAdjustment } from "@/lib/inventory";
import { PRODUCTS_TAG } from "@/lib/products";

export type AdjustFormState = { status: "idle" | "ok" | "error"; message: string };

const plural = (n: number) => `${n} ${n === 1 ? "unit" : "units"}`;

/**
 * Adds or removes units relative to the current stock, e.g. a delivery (+12)
 * or damaged pieces (−2). Unlike setting a figure, this can't conflict with a
 * checkout reserving or returning stock at the same time: both are relative.
 * The range check happens inside the UPDATE, so stock never leaves 0..MAX_STOCK.
 */
export async function adjustStock(_prev: AdjustFormState, formData: FormData): Promise<AdjustFormState> {
  await requireAdmin();

  const id = formData.get("id");
  const delta = formData.get("delta");
  const parsed = adjustStockSchema.safeParse({
    id: typeof id === "string" ? id : "",
    delta: typeof delta === "string" ? delta : "",
  });
  if (!parsed.success) {
    const errors = fieldErrors(parsed.error);
    return { status: "error", message: errors.delta ?? "Something went wrong. Reload and try again." };
  }

  const result = await applyAdjustment(parsed.data.id, parsed.data.delta);
  if (!result.ok) {
    refresh(); // Show the live figure the message refers to.
    if (result.reason === "missing") return { status: "error", message: "This product no longer exists." };
    return {
      status: "error",
      message:
        parsed.data.delta < 0
          ? `Only ${plural(result.stock)} available, so you can remove at most ${result.stock}.`
          : `That would take stock over ${MAX_STOCK.toLocaleString("en-US")}.`,
    };
  }

  updateTag(PRODUCTS_TAG);
  const change = parsed.data.delta > 0 ? `Added ${plural(parsed.data.delta)}.` : `Removed ${plural(-parsed.data.delta)}.`;
  return {
    status: "ok",
    message: result.stock === 0 ? `${change} Now sold out.` : `${change} ${result.stock} available.`,
  };
}
