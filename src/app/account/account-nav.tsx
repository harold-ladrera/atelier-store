"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/app/(auth)/actions";
import { Breadcrumbs } from "@/components/breadcrumbs";

// Single source for the account sections: drives the nav and the breadcrumb trail.
// Static routes only, so usePathname resolves during prerender without Suspense.
const sections = [
  { href: "/account", label: "Overview" },
  { href: "/account/details", label: "Account details" },
] as const;

function useCurrentSection() {
  const pathname = usePathname();
  return sections.find((s) => s.href === pathname);
}

export function AccountBreadcrumbs() {
  const current = useCurrentSection();
  return (
    <Breadcrumbs
      items={
        current && current.href !== "/account"
          ? [{ label: "Home", href: "/" }, { label: "Account", href: "/account" }, { label: current.label }]
          : [{ label: "Home", href: "/" }, { label: "Account" }]
      }
    />
  );
}

/**
 * Mobile: a horizontally scrolling tab row above the content.
 * Desktop: a sticky vertical list beside it.
 */
export function AccountNav() {
  const current = useCurrentSection();

  return (
    <nav
      aria-label="Account"
      className="-mx-gutter overflow-x-auto border-b border-line px-gutter lg:sticky lg:top-[calc(var(--header-h)+2rem)] lg:mx-0 lg:overflow-visible lg:border-b-0 lg:px-0"
    >
      <ul className="flex gap-7 lg:stack lg:gap-4">
        {sections.map((s) => (
          <li key={s.href} className="shrink-0">
            <Link
              href={s.href}
              aria-current={current?.href === s.href ? "page" : undefined}
              // Mobile tabs: a 2px underline marks the current section on the row's hairline.
              className="label block border-b-2 border-transparent py-4 text-ink-muted transition-colors hover:text-ink aria-[current=page]:border-ink aria-[current=page]:text-ink lg:inline lg:border-b-0 lg:py-0 lg:link-reveal"
            >
              {s.label}
            </Link>
          </li>
        ))}
        <li className="shrink-0 lg:divider lg:mt-2 lg:pt-6">
          <form action={signOut}>
            <button
              type="submit"
              className="label cursor-pointer py-4 text-ink-muted transition-colors hover:text-ink lg:py-0 lg:link-reveal"
            >
              Sign out
            </button>
          </form>
        </li>
      </ul>
    </nav>
  );
}
