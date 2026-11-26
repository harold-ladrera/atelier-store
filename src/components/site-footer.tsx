import Link from "next/link";

const columns = [
  {
    title: "Shop",
    links: ["New In", "Women", "Men", "Bags", "Shoes", "Gifts"],
  },
  {
    title: "Client Services",
    links: ["Contact us", "Shipping", "Returns & exchanges", "Size guide", "Care guide"],
  },
  {
    title: "The House",
    links: ["About Atelier", "Journal", "Sustainability", "Stores", "Careers"],
  },
];

const slug = (s: string) =>
  s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-");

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
          {columns.map((col) => (
            <nav key={col.title} aria-label={col.title} className="stack gap-4">
              <h2 className="eyebrow">{col.title}</h2>
              <ul className="stack gap-2.5">
                {col.links.map((label) => (
                  <li key={label}>
                    <Link href={`/${slug(label)}`} className="text-sm link-reveal">
                      {label}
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
          <ul className="cluster gap-x-6 gap-y-2">
            {["Privacy", "Terms", "Accessibility", "Cookies"].map((l) => (
              <li key={l}>
                <Link href={`/${slug(l)}`} className="text-2xs text-ink-muted link-reveal">
                  {l}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
