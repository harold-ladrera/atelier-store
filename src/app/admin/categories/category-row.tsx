"use client";

import Link from "next/link";
import { useActionState, useId } from "react";
import type { AdminCategoryRow } from "@/lib/admin/catalog";
import { deleteCategory, renameCategory, type CategoryFormState } from "./actions";

const initialState: CategoryFormState = { status: "idle", message: "", fieldErrors: {} };

/**
 * One category: inline rename and delete. Delete is a plain submit with no
 * confirm() dialog, offered only while the category is empty. The server
 * re-checks that (the products FK is ON DELETE RESTRICT), so a product added
 * after this page loaded still blocks it.
 */
export function CategoryRow({ category }: { category: AdminCategoryRow }) {
  const [renameState, rename, renaming] = useActionState(renameCategory, initialState);
  const [deleteState, remove, deleting] = useActionState(deleteCategory, initialState);
  const id = useId();
  const busy = renaming || deleting;
  const { productCount } = category;
  const renameError = renameState.fieldErrors.name ?? (renameState.status === "error" ? renameState.message : "");

  return (
    <tr className="divider align-top" aria-busy={busy || undefined}>
      <td className="py-4 pr-4">
        <form action={rename} noValidate className="stack gap-1">
          <input type="hidden" name="id" value={category.id} />
          <div className="flex items-center gap-2">
            <label htmlFor={id} className="sr-only">
              Name for {category.slug}
            </label>
            {/* Keyed on the saved name: after a rename (here or elsewhere) the
                field re-mounts showing the live value. */}
            <input
              key={category.name}
              id={id}
              name="name"
              defaultValue={renameState.status === "error" ? renameState.values?.name : category.name}
              maxLength={60}
              required
              autoComplete="off"
              disabled={busy}
              aria-invalid={renameError ? true : undefined}
              aria-describedby={`${id}-message`}
              className="field w-56"
            />
            <button type="submit" className="btn btn-secondary btn-sm" disabled={busy}>
              {renaming ? "Saving…" : "Rename"}
            </button>
          </div>
          <p
            id={`${id}-message`}
            aria-live="polite"
            className={`text-2xs ${renameError ? "text-sale" : "text-ink-muted"}`}
          >
            {renameError || (renameState.status === "ok" ? renameState.message : "")}
          </p>
        </form>
      </td>
      <td className="py-4 pr-4 pt-6">
        <Link href={`/collections/${category.slug}`} className="link-reveal font-mono text-2xs">
          /collections/{category.slug}
        </Link>
      </td>
      <td className="py-4 pr-6 pt-6 text-right tabular-nums">
        {productCount > 0 ? (
          <Link
            href={`/admin/products?category=${category.slug}`}
            className="link-reveal"
            aria-label={`${productCount} ${productCount === 1 ? "product" : "products"} in ${category.name}`}
          >
            {productCount}
          </Link>
        ) : (
          0
        )}
      </td>
      <td className="py-4">
        <form action={remove} noValidate className="stack gap-1">
          <input type="hidden" name="id" value={category.id} />
          <button
            type="submit"
            className="btn btn-ghost btn-sm self-start"
            disabled={busy || productCount > 0}
            aria-describedby={`${id}-delete-message`}
          >
            {deleting ? "Deleting…" : <>Delete<span className="sr-only"> {category.name}</span></>}
          </button>
          <p
            id={`${id}-delete-message`}
            aria-live="polite"
            className={`max-w-56 text-2xs ${deleteState.status === "error" ? "text-sale" : "text-ink-muted"}`}
          >
            {deleteState.status === "error"
              ? deleteState.message
              : productCount > 0
                ? "Move its products to another category to delete it."
                : ""}
          </p>
        </form>
      </td>
    </tr>
  );
}
