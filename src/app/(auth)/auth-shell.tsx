import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { getSession, safeNext } from "@/lib/auth/session";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * Shared layout for /sign-in and /sign-up. The heading is in the static shell;
 * the form streams in behind Suspense because it reads the session (signed-in
 * visitors are sent on to `next`) and `searchParams`.
 */
export function AuthShell({
  eyebrow,
  title,
  searchParams,
  form,
  fields = 2,
}: {
  eyebrow: string;
  title: string;
  searchParams: SearchParams;
  form: (next: string) => ReactNode;
  /** Number of inputs in the form, so the loading skeleton matches its height. */
  fields?: number;
}) {
  return (
    <section aria-labelledby="auth-title" className="container-page py-section">
      <div className="mx-auto stack w-full max-w-sm gap-8">
        <header className="stack gap-3 text-center">
          <p className="eyebrow">{eyebrow}</p>
          <h1 id="auth-title" className="text-h1">
            {title}
          </h1>
        </header>
        <Suspense fallback={<FormSkeleton fields={fields} />}>
          {searchParams.then(({ next }) => (
            <RedirectIfSignedIn next={safeNext(Array.isArray(next) ? next[0] : next)}>{form}</RedirectIfSignedIn>
          ))}
        </Suspense>
      </div>
    </section>
  );
}

async function RedirectIfSignedIn({ next, children }: { next: string; children: (next: string) => ReactNode }) {
  if (await getSession()) redirect(next);
  return children(next);
}

/* Mirrors the form layout so the stream-in doesn't shift the page. */
function FormSkeleton({ fields }: { fields: number }) {
  return (
    <div aria-busy="true" aria-label="Loading form" className="stack animate-pulse gap-5">
      {Array.from({ length: fields }, (_, i) => (
        <div key={i} className="stack gap-2">
          <div className="h-3 w-16 bg-surface" />
          <div className="h-12 w-full border border-line" />
        </div>
      ))}
      <div className="mt-2 h-12 w-full bg-surface" />
    </div>
  );
}
