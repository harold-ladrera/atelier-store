"use client";

import { useActionState, useEffect, useId, useRef, type ReactNode } from "react";
import { SpinnerIcon } from "@/components/icons";
import type { ProductField } from "@/lib/admin/validation";
import { createProduct, updateProduct, type ProductFormState } from "./actions";

export type ProductFormValues = Record<Exclude<ProductField, "slug" | "stock">, string> & {
  slug?: string;
  stock?: string;
};

const initialState: ProductFormState = { status: "idle", message: "", fieldErrors: {} };

/**
 * Create or edit a product. Plain inputs posted to a Server Action, which
 * validates everything again server-side. After a submit the form shows what
 * was sent (React resets uncontrolled fields to their default value), so
 * nothing the admin typed is lost on an error.
 */
export function ProductForm({
  mode,
  productId,
  slug,
  categories,
  defaults,
}: {
  mode: "create" | "edit";
  productId?: number;
  /** Shown read-only when editing: URLs, bags and order history refer to it. */
  slug?: string;
  categories: { id: number; name: string }[];
  defaults: ProductFormValues;
}) {
  const [state, action, pending] = useActionState(mode === "create" ? createProduct : updateProduct, initialState);
  const values = { ...defaults, ...state.values } as ProductFormValues;
  const errors = state.fieldErrors;
  const alertRef = useRef<HTMLParagraphElement>(null);

  // Move focus to the summary so keyboard and screen-reader users hear what went wrong.
  useEffect(() => {
    if (state.status === "error") alertRef.current?.focus();
  }, [state]);

  return (
    <form action={action} noValidate aria-busy={pending || undefined} className="stack gap-10">
      {productId !== undefined && <input type="hidden" name="id" value={productId} />}

      {state.status === "error" && (
        <p
          ref={alertRef}
          role="alert"
          tabIndex={-1}
          className="border border-sale px-4 py-3 text-sm text-sale focus:outline-none"
        >
          {state.message}
        </p>
      )}

      <fieldset disabled={pending} className="stack gap-10 disabled:opacity-60">
        <Section title="Details">
          <Field label="Name" name="name" error={errors.name}>
            {(p) => <input {...p} defaultValue={values.name} maxLength={120} required className="field" />}
          </Field>
          {mode === "create" ? (
            <Field
              label="Slug"
              name="slug"
              error={errors.slug}
              hint="The address: /products/your-slug. Leave blank to make one from the name. It can't be changed later."
            >
              {(p) => (
                <input
                  {...p}
                  defaultValue={values.slug}
                  maxLength={100}
                  pattern="[a-z0-9]+(-[a-z0-9]+)*"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="field"
                />
              )}
            </Field>
          ) : (
            <div className="stack gap-2">
              <p className="label">Slug</p>
              <p className="text-sm text-ink-muted">
                /products/{slug} <span className="block text-2xs">Fixed after creation.</span>
              </p>
            </div>
          )}
          <Field label="Description" name="description" error={errors.description} wide>
            {(p) => (
              <textarea {...p} defaultValue={values.description} rows={4} maxLength={2000} required className="field py-3" />
            )}
          </Field>
          <Field label="Details" name="details" error={errors.details} hint="One per line, up to 20." wide>
            {(p) => <textarea {...p} defaultValue={values.details} rows={5} className="field py-3" />}
          </Field>
        </Section>

        <Section title="Price">
          <Field label="Price (USD)" name="priceCents" error={errors.priceCents} hint="For example 245 or 19.99.">
            {(p) => <input {...p} defaultValue={values.priceCents} inputMode="decimal" required className="field" />}
          </Field>
          <Field
            label="Original price (USD)"
            name="compareAtPriceCents"
            error={errors.compareAtPriceCents}
            hint="Only when on sale; shown struck through. Leave blank otherwise."
          >
            {(p) => <input {...p} defaultValue={values.compareAtPriceCents} inputMode="decimal" className="field" />}
          </Field>
        </Section>

        <Section title="Organisation">
          <Field label="Category" name="categoryId" error={errors.categoryId}>
            {(p) => (
              <select {...p} defaultValue={values.categoryId} required className="field">
                <option value="" disabled>
                  Choose a category
                </option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Badge" name="badge" error={errors.badge}>
            {(p) => (
              <select {...p} defaultValue={values.badge} className="field">
                <option value="">None</option>
                <option value="New">New</option>
                <option value="Sale">Sale</option>
                <option value="Limited">Limited</option>
              </select>
            )}
          </Field>
          <Field label="Colours" name="colors" error={errors.colors} hint="How many colourways; display only.">
            {(p) => (
              <input {...p} type="number" defaultValue={values.colors} min={1} max={99} inputMode="numeric" className="field" />
            )}
          </Field>
        </Section>

        <Section title="Image">
          <Field
            label="Image URL"
            name="imageUrl"
            error={errors.imageUrl}
            hint="An Unsplash photo URL: https://images.unsplash.com/photo-…"
            wide
          >
            {(p) => <input {...p} type="url" defaultValue={values.imageUrl} required className="field" />}
          </Field>
        </Section>

        {mode === "create" && (
          <Section title="Availability">
            <Field label="Stock" name="stock" error={errors.stock} hint="Units available. 0 shows the piece as sold out.">
              {(p) => (
                <input
                  {...p}
                  type="number"
                  defaultValue={values.stock}
                  min={0}
                  inputMode="numeric"
                  required
                  className="field"
                />
              )}
            </Field>
          </Section>
        )}
      </fieldset>

      <div className="cluster gap-4 divider pt-6">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending && <SpinnerIcon className="animate-spin" />}
          {mode === "create" ? (pending ? "Creating…" : "Create product") : pending ? "Saving…" : "Save changes"}
        </button>
        <p role="status" className="text-sm text-ink-muted">
          {state.status === "ok" ? state.message : ""}
        </p>
      </div>
    </form>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="stack gap-6">
      <legend className="label mb-6 w-full divider pt-6">{title}</legend>
      <div className="grid gap-6 md:grid-cols-2">{children}</div>
    </fieldset>
  );
}

type ControlProps = {
  id: string;
  name: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
};

function Field({
  label,
  name,
  error,
  hint,
  wide = false,
  children,
}: {
  label: string;
  name: ProductField;
  error?: string;
  hint?: string;
  /** Spans both columns from `md`. */
  wide?: boolean;
  children: (props: ControlProps) => ReactNode;
}) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;

  return (
    <div className={`stack gap-2 ${wide ? "md:col-span-2" : ""}`}>
      <label htmlFor={id} className="label">
        {label}
      </label>
      {children({ id, name, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy })}
      {hint && (
        <p id={`${id}-hint`} className="text-2xs text-ink-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm text-sale">
          {error}
        </p>
      )}
    </div>
  );
}
