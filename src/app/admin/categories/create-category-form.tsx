"use client";

import { useActionState, useId } from "react";
import { createCategory, type CategoryFormState } from "./actions";

const initialState: CategoryFormState = { status: "idle", message: "", fieldErrors: {} };

/** Name plus an optional slug. The server validates both again and derives a blank slug from the name. */
export function CreateCategoryForm() {
  const [state, action, pending] = useActionState(createCategory, initialState);
  const values = state.values ?? {};
  const errors = state.fieldErrors;
  const id = useId();

  const describe = (field: "name" | "slug", hint?: boolean) =>
    [hint && `${id}-${field}-hint`, errors[field] && `${id}-${field}-error`].filter(Boolean).join(" ") || undefined;

  return (
    <form action={action} noValidate aria-busy={pending || undefined} className="stack gap-4">
      <h2 className="eyebrow">New category</h2>
      <fieldset disabled={pending} className="grid gap-4 disabled:opacity-60 md:grid-cols-[1fr_1fr_auto] md:items-start">
        <div className="stack gap-2">
          <label htmlFor={`${id}-name`} className="label">
            Name
          </label>
          <input
            id={`${id}-name`}
            name="name"
            defaultValue={values.name}
            maxLength={60}
            required
            autoComplete="off"
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={describe("name")}
            className="field"
          />
          {errors.name && (
            <p id={`${id}-name-error`} className="text-sm text-sale">
              {errors.name}
            </p>
          )}
        </div>
        <div className="stack gap-2">
          <label htmlFor={`${id}-slug`} className="label">
            Slug <span className="normal-case tracking-normal text-ink-muted">(optional)</span>
          </label>
          <input
            id={`${id}-slug`}
            name="slug"
            defaultValue={values.slug}
            maxLength={60}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={errors.slug ? true : undefined}
            aria-describedby={describe("slug", true)}
            className="field"
          />
          <p id={`${id}-slug-hint`} className="text-2xs text-ink-muted">
            The address: /collections/your-slug. Leave blank to make one from the name. It can&rsquo;t be changed
            later.
          </p>
          {errors.slug && (
            <p id={`${id}-slug-error`} className="text-sm text-sale">
              {errors.slug}
            </p>
          )}
        </div>
        {/* Spacer label keeps the button level with the inputs from md up. */}
        <div className="stack gap-2">
          <span aria-hidden className="label invisible hidden md:block">
            &nbsp;
          </span>
          <button type="submit" className="btn btn-primary">
            {pending ? "Creating…" : "Create"}
          </button>
        </div>
      </fieldset>
      <p aria-live="polite" className={`text-sm ${state.status === "error" ? "text-sale" : "text-ink-muted"}`}>
        {state.message}
      </p>
    </form>
  );
}
