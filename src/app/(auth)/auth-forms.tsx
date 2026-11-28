"use client";

import Link from "next/link";
import { useId, useState, useTransition, type FormEvent } from "react";
import { z } from "zod";
import { authClient } from "@/lib/auth/client";
import { signInSchema, signUpSchema, type AuthField, type FieldErrors } from "@/lib/auth/validation";

// `next` is already sanitised server-side (safeNext) before it reaches these forms.

export function SignInForm({ next }: { next: string }) {
  return <AuthForm mode="sign-in" next={next} />;
}

export function SignUpForm({ next }: { next: string }) {
  return <AuthForm mode="sign-up" next={next} />;
}

function AuthForm({ mode, next }: { mode: "sign-in" | "sign-up"; next: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const errorId = useId();
  const isSignUp = mode === "sign-up";

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const parsed = (isSignUp ? signUpSchema : signInSchema).safeParse(data);
    if (!parsed.success) {
      setError(undefined);
      setFieldErrors(z.flattenError(parsed.error).fieldErrors);
      return;
    }
    setFieldErrors({});

    startTransition(async () => {
      // Goes through /api/auth, so Better Auth's rate limiter and origin check apply.
      const { error } = isSignUp
        ? await authClient.signUp.email(parsed.data as z.infer<typeof signUpSchema>)
        : await authClient.signIn.email(parsed.data);

      if (error) {
        setError(
          error.status === 429
            ? "Too many attempts. Please wait a moment and try again."
            : isSignUp
              ? "We couldn't create an account with those details. If you already have one, sign in instead."
              : "Invalid email or password.",
        );
        return;
      }
      // Full navigation, not router.replace: routes prefetched while signed out
      // (e.g. /account → the proxy's redirect to /sign-in) sit in the client
      // router cache and would be reused, bouncing the user back here.
      window.location.assign(next);
    });
  }

  const otherHref = `${isSignUp ? "/sign-in" : "/sign-up"}${next === "/account" ? "" : `?next=${encodeURIComponent(next)}`}`;

  return (
    <form onSubmit={onSubmit} noValidate className="stack gap-5" aria-describedby={error ? errorId : undefined}>
      {error && (
        <p id={errorId} role="alert" className="border border-sale px-4 py-3 text-sm text-sale">
          {error}
        </p>
      )}

      {isSignUp && (
        <Field name="name" label="Name" autoComplete="name" errors={fieldErrors.name} />
      )}
      <Field name="email" label="Email" type="email" autoComplete="email" errors={fieldErrors.email} />
      <Field
        name="password"
        label="Password"
        type="password"
        autoComplete={isSignUp ? "new-password" : "current-password"}
        hint={isSignUp ? "At least 8 characters." : undefined}
        errors={fieldErrors.password}
      />

      <button type="submit" className="btn btn-primary btn-block mt-2" disabled={pending}>
        {pending ? (isSignUp ? "Creating account…" : "Signing in…") : isSignUp ? "Create account" : "Sign in"}
      </button>

      <p className="divider pt-5 text-sm text-ink-muted">
        {isSignUp ? "Already have an account? " : "New to Atelier? "}
        <Link href={otherHref} className="link text-ink">
          {isSignUp ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </form>
  );
}

function Field({
  name,
  label,
  type = "text",
  autoComplete,
  hint,
  errors,
}: {
  name: AuthField;
  label: string;
  type?: string;
  autoComplete: string;
  hint?: string;
  errors?: string[];
}) {
  const id = useId();
  const message = errors?.[0];
  const describedBy = message ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div className="stack gap-2">
      <label htmlFor={id} className="label">
        {label}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        required
        autoComplete={autoComplete}
        aria-invalid={message ? true : undefined}
        aria-describedby={describedBy}
        className="field"
      />
      {message ? (
        <p id={`${id}-error`} className="text-sm text-sale">
          {message}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="text-sm text-ink-muted">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
