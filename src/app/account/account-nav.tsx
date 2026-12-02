"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { signOut } from "@/app/(auth)/actions";
import { Breadcrumbs } from "@/components/breadcrumbs";

// Single source for the account sections: drives the nav and the breadcrumb trail.
const sections = [
  { href: "/account", label: "Overview" },
  { href: "/account/orders", label: "Orders" },
  { href: "/account/wishlist", label: "Wishlist" },
  { href: "/account/details", label: "Account details" },
] as const;

type Section = (typeof sections)[number];

/** The section a path belongs to; nested pages (an order) belong to their section. */
function sectionFor(pathname: string): Section | undefined {
  return sections.find((s) => pathname === s.href || (s.href !== "/account" && pathname.startsWith(`${s.href}/`)));
}

// /account/orders/[id] has a param unknown at build time, so usePathname
// suspends there. Each consumer renders a neutral fallback (no current
// section) so the rest of the layout stays in the static shell.

export function AccountBreadcrumbs() {
  return (
    <Suspense fallback={<BreadcrumbTrail />}>
      <CurrentBreadcrumbs />
    </Suspense>
  );
}

function CurrentBreadcrumbs() {
  const pathname = usePathname();
  return <BreadcrumbTrail current={sectionFor(pathname)} nested={pathname !== sectionFor(pathname)?.href} />;
}

function BreadcrumbTrail({ current, nested = false }: { current?: Section; nested?: boolean }) {
  const home = { label: "Home", href: "/" };
  if (!current || current.href === "/account") return <Breadcrumbs items={[home, { label: "Account" }]} />;

  const account = { label: "Account", href: "/account" };
  return (
    <Breadcrumbs
      items={
        nested
          ? [home, account, { label: current.label, href: current.href }, { label: "Order" }]
          : [home, account, { label: current.label }]
      }
    />
  );
}

/**
 * Mobile: a horizontally scrolling tab row above the content.
 * Desktop: a sticky vertical list beside it.
 */
export function AccountNav() {
  return (
    <Suspense fallback={<NavList />}>
      <CurrentNav />
    </Suspense>
  );
}

function CurrentNav() {
  return <NavList current={sectionFor(usePathname())} />;
}

function NavList({ current }: { current?: Section }) {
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
