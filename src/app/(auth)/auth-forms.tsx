"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, useTransition, type FormEvent, type KeyboardEvent } from "react";
import { z } from "zod";
import { EyeIcon, EyeOffIcon, SpinnerIcon } from "@/components/icons";
import { claimPendingWishlist } from "@/app/wishlist/actions";
import { authClient } from "@/lib/auth/client";
import {
  MIN_PASSWORD_LENGTH,
  signInSchema,
  signUpSchema,
  type AuthField,
  type FieldErrors,
} from "@/lib/auth/validation";

// `next` is already sanitised server-side (safeNext) before it reaches these forms.

export function SignInForm({ next }: { next: string }) {
  return <AuthForm mode="sign-in" next={next} />;
}

export function SignUpForm({ next }: { next: string }) {
  return <AuthForm mode="sign-up" next={next} />;
}

type Mode = "sign-in" | "sign-up";

const copy = {
  "sign-in": {
    submit: "Sign in",
    pending: "Signing in…",
    done: "Signed in. Redirecting…",
    rejected: "That email and password don't match our records. Check them and try again.",
    switchPrompt: "New to Atelier? ",
    switchLabel: "Create an account",
    switchPath: "/sign-up",
  },
  "sign-up": {
    submit: "Create account",
    pending: "Creating account…",
    done: "Account created. Redirecting…",
    rejected: "We couldn't create an account with those details. If you already have one, sign in instead.",
    switchPrompt: "Already have an account? ",
    switchLabel: "Sign in",
    switchPath: "/sign-in",
  },
} satisfies Record<Mode, Record<string, string>>;

/** Map a Better Auth client error (or thrown fetch failure) to customer-facing copy. */
function describeError(mode: Mode, status: number | undefined): string {
  if (status === 429) return "Too many attempts. Please wait a minute, then try again.";
  if (!status) return "We couldn't reach Atelier. Check your connection and try again.";
  if (status >= 500) return "Something went wrong on our side. Please try again in a moment.";
  return copy[mode].rejected;
}

function AuthForm({ mode, next }: { mode: Mode; next: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLParagraphElement>(null);
  const [pending, startTransition] = useTransition();
  // Stays true after success so the form remains locked during the full-page navigation.
  const [redirecting, setRedirecting] = useState(false);
  const [error, setError] = useState<string>();
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const errorId = useId();
  const isSignUp = mode === "sign-up";
  const schema = isSignUp ? signUpSchema : signInSchema;
  const t = copy[mode];
  const busy = pending || redirecting;

  // Move focus to a request error so keyboard and screen-reader users land on the explanation.
  useEffect(() => {
    if (error) alertRef.current?.focus();
  }, [error]);

  function validate() {
    const data = Object.fromEntries(new FormData(formRef.current!));
    const parsed = schema.safeParse(data);
    return { parsed, errors: parsed.success ? {} : (z.flattenError(parsed.error).fieldErrors as FieldErrors) };
  }

  /** Re-check one field without surfacing errors for fields the visitor hasn't reached. */
  function revalidateField(name: AuthField) {
    const { errors } = validate();
    setFieldErrors((prev) => ({ ...prev, [name]: errors[name] }));
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setSubmitted(true);
    setError(undefined);

    const { parsed, errors } = validate();
    setFieldErrors(errors);
    if (!parsed.success) {
      const first = (Object.keys(errors) as AuthField[])[0];
      formRef.current?.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus();
      return;
    }

    startTransition(async () => {
      let status: number | undefined;
      try {
        // Goes through /api/auth, so Better Auth's rate limiter and origin check apply.
        const { error } = isSignUp
          ? await authClient.signUp.email(parsed.data as z.infer<typeof signUpSchema>)
          : await authClient.signIn.email(parsed.data);
        if (!error) {
          setRedirecting(true);
          // Saves the piece a signed-out shopper tried to save, now that they're signed in.
          await claimPendingWishlist().catch(() => {});
          // Full navigation, not router.replace: routes prefetched while signed out
          // (e.g. /account → the proxy's redirect to /sign-in) sit in the client
          // router cache and would be reused, bouncing the user back here.
          window.location.assign(next);
          return;
        }
        status = error.status;
      } catch {
        status = undefined; // network failure: fetch rejected
      }
      setError(describeError(mode, status));
    });
  }

  const otherHref = `${t.switchPath}${next === "/account" ? "" : `?next=${encodeURIComponent(next)}`}`;

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      // If submitted before hydration, the browser's default GET would put the
      // password in the URL (history, logs). POST keeps it in the body.
      method="post"
      noValidate
      aria-busy={busy || undefined}
      aria-describedby={error ? errorId : undefined}
      className="stack gap-5"
    >
      {error && (
        <p
          id={errorId}
          ref={alertRef}
          role="alert"
          tabIndex={-1}
          className="border border-sale px-4 py-3 text-sm text-sale focus:outline-none"
        >
          {error}
        </p>
      )}

      {/* `disabled` on the fieldset locks every input while the request is in flight. */}
      <fieldset disabled={busy} className="stack gap-5 disabled:opacity-60">
        {isSignUp && (
          <Field
            name="name"
            label="Name"
            autoComplete="name"
            errors={fieldErrors.name}
            submitted={submitted}
            onRevalidate={revalidateField}
          />
        )}
        <Field
          name="email"
          label="Email"
          type="email"
          inputMode="email"
          autoComplete="email"
          errors={fieldErrors.email}
          submitted={submitted}
          onRevalidate={revalidateField}
        />
        <PasswordField
          isNew={isSignUp}
          errors={fieldErrors.password}
          submitted={submitted}
          onRevalidate={revalidateField}
        />
      </fieldset>

      <button type="submit" className="btn btn-primary btn-block mt-2" disabled={busy}>
        {busy && <SpinnerIcon className="animate-spin" />}
        {redirecting ? "Redirecting…" : pending ? t.pending : t.submit}
      </button>
      {/* Announces progress; the button text alone isn't reliably re-read. */}
      <p role="status" className="sr-only">
        {redirecting ? t.done : pending ? t.pending : ""}
      </p>

      <p className="divider pt-5 text-sm text-ink-muted">
        {t.switchPrompt}
        <Link href={otherHref} className="link text-ink">
          {t.switchLabel}
        </Link>
      </p>
    </form>
  );
}

type FieldBehaviour = {
  errors?: string[];
  /** After the first submit attempt, blur validates even empty fields. */
  submitted: boolean;
  onRevalidate: (name: AuthField) => void;
};

/**
 * Validation timing: a field is checked when the visitor leaves it (if they
 * typed something, or already tried to submit), and while it shows an error it
 * re-checks on every keystroke so the message clears the moment it's fixed.
 */
function useFieldValidation(name: AuthField, { errors, submitted, onRevalidate }: FieldBehaviour) {
  const message = errors?.[0];
  return {
    message,
    handlers: {
      onBlur: (e: { currentTarget: HTMLInputElement }) => {
        if (submitted || e.currentTarget.value !== "") onRevalidate(name);
      },
      onInput: () => {
        if (message) onRevalidate(name);
      },
    },
  };
}

function Field({
  name,
  label,
  type = "text",
  inputMode,
  autoComplete,
  ...behaviour
}: FieldBehaviour & {
  name: AuthField;
  label: string;
  type?: string;
  inputMode?: "email";
  autoComplete: string;
}) {
  const id = useId();
  const { message, handlers } = useFieldValidation(name, behaviour);

  return (
    <div className="stack gap-2">
      <label htmlFor={id} className="label">
        {label}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        inputMode={inputMode}
        required
        autoComplete={autoComplete}
        autoCapitalize={type === "email" ? "none" : undefined}
        spellCheck={type === "email" ? false : undefined}
        aria-invalid={message ? true : undefined}
        aria-describedby={message ? `${id}-error` : undefined}
        className="field"
        {...handlers}
      />
      {message && <FieldError id={`${id}-error`}>{message}</FieldError>}
    </div>
  );
}

function PasswordField({ isNew, ...behaviour }: FieldBehaviour & { isNew: boolean }) {
  const id = useId();
  const { message, handlers } = useFieldValidation("password", behaviour);
  const [visible, setVisible] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [length, setLength] = useState(0);

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    setCapsLock(e.getModifierState?.("CapsLock") ?? false);
  }

  const lengthMet = length >= MIN_PASSWORD_LENGTH;
  const describedBy = [message ? `${id}-error` : isNew && `${id}-hint`, capsLock && `${id}-caps`]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="stack gap-2">
      <label htmlFor={id} className="label">
        Password
      </label>
      <div className="relative">
        <input
          id={id}
          name="password"
          type={visible ? "text" : "password"}
          required
          autoComplete={isNew ? "new-password" : "current-password"}
          minLength={isNew ? MIN_PASSWORD_LENGTH : undefined}
          aria-invalid={message ? true : undefined}
          aria-describedby={describedBy || undefined}
          className="field pr-12"
          onKeyDown={onKey}
          onKeyUp={onKey}
          onChange={(e) => setLength(e.currentTarget.value.length)}
          onBlur={(e) => {
            setCapsLock(false);
            handlers.onBlur(e);
          }}
          onInput={handlers.onInput}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          aria-controls={id}
          className="btn-icon absolute inset-y-0 right-0 my-auto mr-0.5"
        >
          {visible ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      </div>

      {message ? (
        <FieldError id={`${id}-error`}>{message}</FieldError>
      ) : (
        isNew && (
          <p
            id={`${id}-hint`}
            className={`text-sm transition-colors ${lengthMet ? "text-success" : "text-ink-muted"}`}
          >
            {lengthMet ? "✓ " : ""}At least {MIN_PASSWORD_LENGTH} characters
            {length > 0 && !lengthMet && <span className="tabular-nums"> ({length}/{MIN_PASSWORD_LENGTH})</span>}
          </p>
        )
      )}
      {capsLock && (
        <p id={`${id}-caps`} className="text-sm text-ink-muted">
          Caps Lock is on.
        </p>
      )}
    </div>
  );
}

function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} className="text-sm text-sale">
      {children}
    </p>
  );
}
