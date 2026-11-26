import Link from "next/link";
import { BagIcon, CloseIcon, MenuIcon, SearchIcon, UserIcon } from "./icons";

const nav = [
  { href: "/collections/new", label: "New In" },
  { href: "/collections/women", label: "Women" },
  { href: "/collections/men", label: "Men" },
  { href: "/collections/bags", label: "Bags" },
  { href: "/collections/shoes", label: "Shoes" },
  { href: "/journal", label: "Journal" },
];

export function SiteHeader() {
  return (
    <>
      <div className="theme-inverse">
        <p className="container-page py-2.5 text-center eyebrow text-ink">
          Complimentary shipping &amp; returns
          <span className="hidden sm:inline"> on all orders</span>
        </p>
      </div>

      <header className="header-bar">
        <div className="container-page col-span-3 grid grid-cols-[1fr_auto_1fr] items-center">
          {/* Mobile menu: <details> keeps it working without client JS. */}
          <details className="group lg:hidden">
            <summary
              className="btn-icon -ml-3 cursor-pointer list-none [&::-webkit-details-marker]:hidden"
              aria-label="Menu"
            >
              <MenuIcon className="group-open:hidden" />
              <CloseIcon className="hidden group-open:block" />
            </summary>
            <nav
              aria-label="Mobile"
              className="absolute inset-x-0 top-full h-[calc(100svh-var(--header-h))] overflow-y-auto border-t border-line bg-paper"
            >
              <ul className="container-page stack py-6">
                {nav.map((item) => (
                  <li key={item.href} className="divider first:border-t-0">
                    <Link href={item.href} className="block py-4 text-h3">
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="container-page stack gap-3 pb-10">
                <Link href="/account" className="label link-reveal self-start">
                  Account
                </Link>
                <Link href="/stores" className="label link-reveal self-start">
                  Stores
                </Link>
              </div>
            </nav>
          </details>

          <nav aria-label="Primary" className="hidden gap-7 lg:flex">
            {nav.map((item) => (
              <Link key={item.href} href={item.href} className="label link-reveal">
                {item.label}
              </Link>
            ))}
          </nav>

          <Link
            href="/"
            className="col-start-2 text-lg tracking-[0.3em] uppercase lg:text-xl"
          >
            Atelier
          </Link>

          <div className="-mr-3 flex justify-end">
            <Link href="/search" className="btn-icon" aria-label="Search">
              <SearchIcon />
            </Link>
            <Link href="/account" className="btn-icon hidden sm:inline-flex" aria-label="Account">
              <UserIcon />
            </Link>
            <Link href="/bag" className="btn-icon relative" aria-label="Bag, 0 items">
              <BagIcon />
              <span className="absolute top-[0.95rem] left-1/2 -translate-x-1/2 text-[0.5625rem] leading-none tabular-nums">
                0
              </span>
            </Link>
          </div>
        </div>
      </header>
    </>
  );
}
