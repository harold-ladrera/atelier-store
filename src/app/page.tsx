import Image from "next/image";
import Link from "next/link";
import { ArrowRightIcon } from "@/components/icons";
import { NewsletterForm } from "@/components/newsletter-form";
import { ProductCard } from "@/components/product-card";
import {
  campaign,
  collections,
  featuredEdit,
  hero,
  newArrivals,
  stories,
} from "@/lib/catalog";

export default function Home() {
  return (
    <>
      <Hero />
      <Collections />
      <NewArrivals />
      <FeaturedEdit />
      <Campaign />
      <Stories />
      <Services />
      <Newsletter />
    </>
  );
}

function SectionHeading({
  kicker,
  title,
  href,
  linkLabel = "View all",
}: {
  kicker?: string;
  title: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="flex items-end justify-between gap-6">
      <div className="stack gap-2">
        {kicker && <p className="eyebrow">{kicker}</p>}
        <h2 className="text-h2">{title}</h2>
      </div>
      {href && (
        <Link href={href} className="btn btn-ghost shrink-0">
          {linkLabel}
        </Link>
      )}
    </div>
  );
}

/* Two-up editorial hero, collapsing to a single frame on small screens. */
function Hero() {
  return (
    <section
      aria-labelledby="hero-title"
      className="relative grid h-[calc(100svh-var(--header-h)-2.25rem)] min-h-[32rem] max-h-[64rem] md:grid-cols-2"
    >
      <div className="media-cover">
        <Image
          src={hero.primary.image}
          alt={hero.primary.alt}
          fill
          preload
          sizes="(min-width: 48rem) 50vw, 100vw"
          className="object-[50%_30%]"
        />
      </div>
      <div className="media-cover hidden md:block">
        <Image
          src={hero.secondary.image}
          alt={hero.secondary.alt}
          fill
          preload
          sizes="50vw"
          className="object-[50%_25%]"
        />
      </div>

      {/* Scrim keeps the overlay copy legible on any photograph. */}
      <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/60 via-black/10 to-transparent" />

      <div className="theme-inverse absolute inset-x-0 bottom-0 bg-transparent!">
        <div className="container-page stack items-start gap-5 pb-10 md:items-center md:pb-14 md:text-center lg:pb-20">
          <p className="eyebrow text-ink">Autumn / Winter 2026</p>
          <h1 id="hero-title" className="text-display max-w-[12ch]">
            The Quiet Season
          </h1>
          <p className="max-w-md text-ink/80">
            Sculpted coats, soft tailoring and the knits worth keeping for a decade.
          </p>
          <div className="cluster gap-3 pt-2">
            <Link href="/collections/women" className="btn btn-primary">
              Shop women
            </Link>
            <Link href="/collections/men" className="btn btn-secondary">
              Shop men
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function Collections() {
  return (
    <section aria-labelledby="collections-title" className="section container-page stack gap-8">
      <div className="stack gap-2">
        <p className="eyebrow">Shop by category</p>
        <h2 id="collections-title" className="text-h2">
          The collections
        </h2>
      </div>
      <ul className="grid grid-cols-2 gap-2 md:gap-4 lg:grid-cols-4">
        {collections.map((c) => (
          <li key={c.slug}>
            <Link href={`/collections/${c.slug}`} className="group stack gap-3">
              <div className="media-cover aspect-editorial bg-surface">
                <Image
                  src={c.image}
                  alt={c.alt}
                  fill
                  sizes="(min-width: 64rem) 25vw, 50vw"
                  className="transition-transform duration-700 ease-out-soft group-hover:scale-[1.03]"
                />
              </div>
              <span className="cluster gap-2 label">
                <span className="link-reveal group-hover:[background-size:100%_1px]">{c.title}</span>
                <ArrowRightIcon className="transition-transform duration-300 ease-out-soft group-hover:translate-x-1" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function NewArrivals() {
  return (
    <section aria-label="New arrivals" className="section container-page stack gap-8 pt-0">
      <SectionHeading kicker="Just landed" title="New arrivals" href="/collections/new" />
      <ul className="grid-products">
        {newArrivals.map((p) => (
          <li key={p.slug}>
            <ProductCard product={p} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/* Large editorial image paired with a shoppable 2×2 product grid. */
function FeaturedEdit() {
  return (
    <section aria-labelledby="edit-title" className="section divider">
      <div className="container-page grid gap-8 lg:grid-cols-2 lg:gap-12">
        <div className="stack gap-6 lg:sticky lg:top-[calc(var(--header-h)+2rem)] lg:self-start">
          <div className="media-cover aspect-[4/5] bg-surface">
            <Image
              src={featuredEdit.image}
              alt={featuredEdit.alt}
              fill
              sizes="(min-width: 64rem) 50vw, 100vw"
            />
          </div>
        </div>

        <div className="stack gap-8 lg:justify-center">
          <div className="stack max-w-md gap-4">
            <p className="eyebrow">{featuredEdit.kicker}</p>
            <h2 id="edit-title" className="text-h1">
              {featuredEdit.title}
            </h2>
            <p className="text-ink-muted">{featuredEdit.body}</p>
            <Link href="/collections/layering" className="btn btn-secondary self-start">
              Shop the edit
            </Link>
          </div>
          <ul className="grid grid-cols-2 gap-x-2 gap-y-8 md:gap-x-4">
            {featuredEdit.products.map((p) => (
              <li key={p.slug}>
                <ProductCard product={p} sizes="(min-width: 64rem) 25vw, 50vw" />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/* Dark full-bleed brand band. */
function Campaign() {
  return (
    <section aria-labelledby="campaign-title" className="theme-inverse">
      <div className="grid lg:grid-cols-[3fr_2fr]">
        <div className="media-cover aspect-[4/3] lg:aspect-auto lg:min-h-[44rem]">
          <Image src={campaign.image} alt={campaign.alt} fill sizes="(min-width: 64rem) 60vw, 100vw" />
        </div>
        <div className="stack justify-center gap-6 px-(--gutter) py-section lg:px-16 xl:px-24">
          <p className="eyebrow">{campaign.kicker}</p>
          <h2 id="campaign-title" className="text-h1 max-w-[14ch]">
            {campaign.title}
          </h2>
          <p className="max-w-md text-ink-muted">{campaign.body}</p>
          <Link href="/about" className="btn btn-ghost self-start">
            Discover the house
          </Link>
        </div>
      </div>
    </section>
  );
}

function Stories() {
  return (
    <section aria-labelledby="stories-title" className="section container-page stack gap-8">
      <SectionHeading kicker="Journal" title="Stories from the season" href="/journal" linkLabel="Read the journal" />
      <ul className="-mx-(--gutter) flex snap-x snap-mandatory gap-4 overflow-x-auto px-(--gutter) pb-2 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
        {stories.map((s) => (
          <li key={s.slug} className="w-[80%] shrink-0 snap-start sm:w-[45%] md:w-auto">
            <Link href={`/journal/${s.slug}`} className="group stack gap-4">
              <div className="media-cover aspect-editorial bg-surface">
                <Image
                  src={s.image}
                  alt={s.alt}
                  fill
                  sizes="(min-width: 48rem) 33vw, 80vw"
                  className="transition-transform duration-700 ease-out-soft group-hover:scale-[1.03]"
                />
              </div>
              <div className="stack gap-1.5">
                <p className="eyebrow">{s.kicker}</p>
                <h3 className="text-h3 group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4">
                  {s.title}
                </h3>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const services = [
  { title: "Complimentary delivery", body: "Free express shipping on every order, worldwide." },
  { title: "Returns within 30 days", body: "Easy returns and exchanges, collected from your door." },
  { title: "Alterations", body: "In-house tailoring to perfect the fit of any piece." },
  { title: "Gift wrapping", body: "Signature boxes and handwritten notes on request." },
];

function Services() {
  return (
    <section aria-label="Client services" className="divider">
      <div className="container-page">
        {/* 1px gaps over a line-coloured ground draw hairlines between cells only. */}
        <ul className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-4">
          {services.map((s) => (
            <li key={s.title} className="stack gap-2 bg-paper py-8 sm:px-6 lg:py-12">
              <h3 className="label">{s.title}</h3>
              <p className="text-sm text-ink-muted">{s.body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Newsletter() {
  return (
    <section aria-labelledby="newsletter-title" className="section divider bg-surface">
      <div className="container-prose stack items-center gap-5 text-center">
        <p className="eyebrow">Newsletter</p>
        <h2 id="newsletter-title" className="text-h2">
          First to know
        </h2>
        <p className="max-w-sm text-ink-muted">
          Early access to new collections, private sales and stories from the atelier.
        </p>
        <div className="w-full max-w-md pt-2">
          <NewsletterForm />
        </div>
        <p className="text-2xs text-ink-muted">
          By subscribing you agree to our{" "}
          <Link href="/privacy" className="link">
            privacy policy
          </Link>
          .
        </p>
      </div>
    </section>
  );
}
