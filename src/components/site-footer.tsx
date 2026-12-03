import Link from "next/link";
import { aboutLink, journalLink, shopNav, storesLink, visibleLinks, type NavLink } from "./site-nav";

// Links marked `hidden` have no page yet; a column with nothing left to show is dropped.
const columns = [
  {
    title: "Shop",
    links: [...shopNav, { href: "/gifts", label: "Gifts", hidden: true }],
  },
  {
    title: "Client Services",
    links: [
      { href: "/contact-us", label: "Contact us", hidden: true },
      { href: "/shipping", label: "Shipping", hidden: true },
      { href: "/returns-and-exchanges", label: "Returns & exchanges", hidden: true },
      { href: "/size-guide", label: "Size guide", hidden: true },
      { href: "/care-guide", label: "Care guide", hidden: true },
    ],
  },
  {
    title: "The House",
    links: [
      aboutLink,
      journalLink,
      { href: "/sustainability", label: "Sustainability", hidden: true },
      storesLink,
      { href: "/careers", label: "Careers", hidden: true },
    ],
  },
] satisfies { title: string; links: NavLink[] }[];

const visibleColumns = columns
  .map((col) => ({ ...col, links: visibleLinks(col.links) }))
  .filter((col) => col.links.length > 0);

const legal = visibleLinks([
  { href: "/privacy", label: "Privacy", hidden: true },
  { href: "/terms", label: "Terms", hidden: true },
  { href: "/accessibility", label: "Accessibility", hidden: true },
  { href: "/cookies", label: "Cookies", hidden: true },
]);

export function SiteFooter() {
  return (
    <footer className="theme-inverse">
      <div className="container-page section grid gap-12 lg:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="stack gap-4">
          <Link href="/" className="text-lg tracking-[0.3em] uppercase">
            Atelier
          </Link>
          <p className="max-w-xs text-sm text-ink-muted">
            Considered clothing and accessories, made in small runs by the workshops we
            know by name.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-10 sm:grid-cols-3 lg:col-span-3">
          {visibleColumns.map((col) => (
            <nav key={col.title} aria-label={col.title} className="stack gap-4">
              <h2 className="eyebrow">{col.title}</h2>
              <ul className="stack gap-2.5">
                {col.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-sm link-reveal">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>

      <div className="divider">
        <div className="container-page flex flex-col gap-3 py-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-2xs text-ink-muted">© 2026 Atelier. All rights reserved.</p>
          {legal.length > 0 && (
            <ul className="cluster gap-x-6 gap-y-2">
              {legal.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-2xs text-ink-muted link-reveal">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </footer>
  );
}
