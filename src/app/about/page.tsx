import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { about } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "About Atelier — Atelier",
  description: about.hero.body,
};

export default function AboutPage() {
  const { hero, intro, principles, workshops } = about;

  return (
    <>
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: hero.title }]} />

      {/* Portrait on phones so the frame keeps its height, widening with the viewport. */}
      <div className="container-page">
        <header className="relative media-cover aspect-[4/5] bg-surface sm:aspect-[3/2] lg:aspect-[21/9]">
          <Image
            src={hero.image}
            alt={hero.alt}
            fill
            preload
            sizes="(min-width: 120rem) 1792px, 100vw"
            style={{ objectPosition: hero.focus }}
          />
          {/* Scrim keeps the overlay copy legible on any photograph. */}
          <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/65 via-black/15 to-transparent lg:bg-linear-to-r lg:from-black/60 lg:via-black/20" />
          <div className="theme-inverse absolute inset-x-0 bottom-0 bg-transparent!">
            <div className="stack max-w-xl items-start gap-3 p-6 md:p-10 lg:p-14">
              <p className="eyebrow text-ink">{hero.kicker}</p>
              <h1 className="text-display">{hero.title}</h1>
              <p className="text-ink/80">{hero.body}</p>
            </div>
          </div>
        </header>
      </div>

      <section aria-labelledby="intro-title" className="section container-prose stack gap-6">
        <h2 id="intro-title" className="text-h1">
          {intro.title}
        </h2>
        {intro.body.map((p) => (
          <p key={p} className="text-ink-muted">
            {p}
          </p>
        ))}
      </section>

      <section aria-label="Our principles" className="divider">
        <div className="container-page">
          {/* 1px gaps over a line-coloured ground draw hairlines between cells only. */}
          <ul className="grid gap-px bg-line md:grid-cols-3">
            {principles.map((p) => (
              <li key={p.title} className="stack gap-2 bg-paper py-8 md:px-6 lg:py-12">
                <h3 className="label">{p.title}</h3>
                <p className="text-sm text-ink-muted">{p.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="workshops-title" className="section divider">
        <div className="container-page grid gap-8 lg:grid-cols-2 lg:items-center lg:gap-12">
          <div className="media-cover aspect-[4/5] bg-surface">
            <Image
              src={workshops.image}
              alt={workshops.alt}
              fill
              sizes="(min-width: 64rem) 50vw, 100vw"
            />
          </div>
          <div className="stack max-w-md gap-4">
            <p className="eyebrow">{workshops.kicker}</p>
            <h2 id="workshops-title" className="text-h1">
              {workshops.title}
            </h2>
            <p className="text-ink-muted">{workshops.body}</p>
            <Link href="/collections/new" className="btn btn-secondary mt-2 self-start">
              Shop new arrivals
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
