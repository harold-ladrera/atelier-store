import Link from "next/link";

export type Crumb = { label: string; href?: string };

/** Trail above page content. The last crumb is the current page and is not linked. */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="container-page py-4 lg:py-6">
      <ol className="cluster gap-2 eyebrow">
        {items.map((item, i) =>
          i < items.length - 1 && item.href ? (
            <li key={item.label} className="cluster gap-2">
              <Link href={item.href} className="link-reveal">
                {item.label}
              </Link>
              <span aria-hidden="true">/</span>
            </li>
          ) : (
            <li key={item.label} aria-current="page" className="text-ink">
              {item.label}
            </li>
          ),
        )}
      </ol>
    </nav>
  );
}
