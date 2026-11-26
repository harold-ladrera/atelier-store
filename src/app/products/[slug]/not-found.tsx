import Link from "next/link";

export default function ProductNotFound() {
  return (
    <section className="section container-prose stack items-center gap-5 text-center">
      <p className="eyebrow">404</p>
      <h1 className="text-h2">This piece is no longer available</h1>
      <p className="max-w-sm text-ink-muted">
        It may have sold out or moved. Explore what has just arrived instead.
      </p>
      <Link href="/collections/new" className="btn btn-primary mt-2">
        Shop new arrivals
      </Link>
    </section>
  );
}
