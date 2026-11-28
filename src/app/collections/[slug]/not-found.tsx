import Link from "next/link";

export default function CollectionNotFound() {
  return (
    <section className="section container-prose stack items-center gap-5 text-center">
      <p className="eyebrow">404</p>
      <h1 className="text-h2">We couldn&rsquo;t find that collection</h1>
      <p className="max-w-sm text-ink-muted">
        It may have been renamed or retired. Explore what has just arrived instead.
      </p>
      <Link href="/collections/new" className="btn btn-primary mt-2">
        Shop new arrivals
      </Link>
    </section>
  );
}
