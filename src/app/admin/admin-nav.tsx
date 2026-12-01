"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { signOut } from "@/app/(auth)/actions";
import { Breadcrumbs, type Crumb } from "@/components/breadcrumbs";

// Single source for the admin sections: drives the nav and the breadcrumb trail.
// Rendering this nav is not access control. It only ever renders inside the
// admin gate, and every page and action checks requireAdmin() itself.
const sections = [
  { href: "/admin/products", label: "Products", item: "Product" },
  { href: "/admin/inventory", label: "Inventory", item: "Product" },
  { href: "/admin/categories", label: "Categories", item: "Category" },
  { href: "/admin/orders", label: "Orders", item: "Order" },
] as const;

type Section = (typeof sections)[number];

/** The section a path belongs to; nested pages (a product, an order) belong to their section. */
function sectionFor(pathname: string): Section | undefined {
  return sections.find((s) => pathname === s.href || pathname.startsWith(`${s.href}/`));
}

// Dynamic segments (/admin/orders/[id]) make usePathname suspend. Each consumer
// renders a neutral fallback with no current section.

export function AdminBreadcrumbs() {
  return (
    <Suspense fallback={<BreadcrumbTrail />}>
      <CurrentBreadcrumbs />
    </Suspense>
  );
}

function CurrentBreadcrumbs() {
  return <BreadcrumbTrail pathname={usePathname()} />;
}

function BreadcrumbTrail({ pathname }: { pathname?: string }) {
  const items: Crumb[] = [{ label: "Home", href: "/" }, { label: "Admin", href: "/admin" }];
  const current = pathname ? sectionFor(pathname) : undefined;

  if (!current) {
    items[1] = { label: "Admin" };
  } else if (pathname === current.href) {
    items.push({ label: current.label });
  } else {
    items.push(
      { label: current.label, href: current.href },
      { label: pathname?.endsWith("/new") ? `New ${current.item.toLowerCase()}` : current.item },
    );
  }
  return <Breadcrumbs items={items} />;
}

/**
 * Mobile: a horizontally scrolling tab row above the content.
 * Desktop: a sticky vertical list beside it.
 */
export function AdminNav() {
  return (
    <Suspense fallback={<NavList />}>
      <CurrentNav />
    </Suspense>
  );
}

function CurrentNav() {
  return <NavList current={sectionFor(usePathname())} />;
}

const linkClass =
  "label block border-b-2 border-transparent py-4 text-ink-muted transition-colors hover:text-ink aria-[current=page]:border-ink aria-[current=page]:text-ink lg:inline lg:border-b-0 lg:py-0 lg:link-reveal";

function NavList({ current }: { current?: Section }) {
  return (
    <nav
      aria-label="Admin"
      className="-mx-gutter overflow-x-auto border-b border-line px-gutter lg:sticky lg:top-[calc(var(--header-h)+2rem)] lg:mx-0 lg:overflow-visible lg:border-b-0 lg:px-0"
    >
      <ul className="flex gap-7 lg:stack lg:gap-4">
        {sections.map((s) => (
          <li key={s.href} className="shrink-0">
            <Link href={s.href} aria-current={current?.href === s.href ? "page" : undefined} className={linkClass}>
              {s.label}
            </Link>
          </li>
        ))}
        <li className="shrink-0 lg:divider lg:mt-2 lg:pt-6">
          <Link href="/" className={linkClass}>
            View store
          </Link>
        </li>
        <li className="shrink-0">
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
