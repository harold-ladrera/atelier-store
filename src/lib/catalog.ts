// Editorial storefront content and display helpers. Product data lives in the
// database — see src/lib/products.ts.

export type Collection = {
  slug: string;
  title: string;
  image: string;
  alt: string;
};

export type Story = {
  slug: string;
  kicker: string;
  title: string;
  image: string;
  alt: string;
};

/** Unsplash source, server-cropped to the given aspect so `object-contain`
 * wells and `object-cover` frames both read as intended. */
function unsplash(id: string, w: number, h: number) {
  return `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&h=${h}&q=80`;
}

const editorial = (id: string) => unsplash(id, 1200, 1600); // 3:4

export const hero = {
  primary: {
    image: unsplash("1539533018447-63fcce2678e3", 1400, 1800),
    alt: "Model in a belted camel trench coat leaning against a concrete wall",
  },
  secondary: {
    image: unsplash("1485968579580-b6d095142e6e", 1400, 1800),
    alt: "Model in a navy check wool coat walking down a city street",
  },
};

export type StockState = "in-stock" | "low-stock" | "sold-out";

export const LOW_STOCK_THRESHOLD = 3;

export function stockStatus(stock: number): { state: StockState; label: string } {
  if (stock <= 0) return { state: "sold-out", label: "Sold out" };
  if (stock <= LOW_STOCK_THRESHOLD) return { state: "low-stock", label: `Only ${stock} left` };
  return { state: "in-stock", label: "In stock" };
}

export const featuredEdit = {
  kicker: "The Layering Edit",
  title: "Built for the in-between",
  body: "Supple leather, washed satin and open knits — pieces cut to sit over one another as the weather turns.",
  image: unsplash("1558769132-cb1aea458c5e", 1400, 1750),
  alt: "Neutral knitwear and cardigans hanging on a wooden rail beside dried pampas grass",
  productSlugs: [
    "leather-biker-jacket",
    "satin-bomber-jacket",
    "fringed-knit-poncho",
    "organic-cotton-tee",
  ],
};

export const collections: Collection[] = [
  {
    slug: "women",
    title: "Women",
    image: editorial("1483985988355-763728e1935b"),
    alt: "Model in a burgundy wool coat and sunglasses carrying shopping bags",
  },
  {
    slug: "men",
    title: "Men",
    image: editorial("1507679799987-c73779587ccf"),
    alt: "Man fastening the button of a navy tailored suit",
  },
  {
    slug: "bags",
    title: "Bags",
    image: editorial("1591561954557-26941169b49e"),
    alt: "Floral-printed leather top-handle bag on display",
  },
  {
    slug: "shoes",
    title: "Shoes",
    image: editorial("1614252235316-8c857d38b5f4"),
    alt: "Close-up of brown polished leather shoes",
  },
];

export type CollectionIntro = {
  kicker: string;
  body: string;
  image: string;
  alt: string;
  /** CSS object-position for the wide crop, so the subject stays in frame. */
  focus: string;
};

/** Editorial banners for /collections/[slug], keyed by category slug.
 * Categories without one get the plain heading. */
export const collectionIntros: Record<string, CollectionIntro> = {
  women: {
    kicker: "Autumn / Winter 2026",
    body: "Dresses cut to move, blouses worked by hand and evening pieces made in runs of twenty.",
    image: unsplash("1483985988355-763728e1935b", 2400, 1350),
    alt: "Model in a burgundy wool coat and sunglasses carrying shopping bags",
    focus: "50% 30%",
  },
  men: {
    kicker: "Autumn / Winter 2026",
    body: "Soft tailoring, crisp shirting and the denim and suede you wear for years.",
    image: unsplash("1507679799987-c73779587ccf", 2400, 1350),
    alt: "Man fastening the button of a navy tailored suit",
    focus: "50% 40%",
  },
};

export const campaign = {
  kicker: "The Atelier",
  title: "Made slowly. Made to be kept.",
  body: "Every piece is cut in small runs by the workshops we have worked beside for years — from Florentine tanneries to the mills of northern Portugal.",
  image: unsplash("1445205170230-053b83016050", 1800, 1350),
  alt: "Warm-lit boutique rail of coats and knitwear",
};

export const stories: Story[] = [
  {
    slug: "milan-in-pale-blue",
    kicker: "Journal",
    title: "Milan, in pale blue",
    image: editorial("1539109136881-3be0616acf4b"),
    alt: "Model in a pale blue coat outside Milan Cathedral",
  },
  {
    slug: "field-notes",
    kicker: "Lookbook",
    title: "Field notes: romance after summer",
    image: editorial("1581044777550-4cfa60707c03"),
    alt: "Model in a ruffled pink dress standing in a dry golden field",
  },
  {
    slug: "the-knit-archive",
    kicker: "Craft",
    title: "Inside the knit archive",
    image: editorial("1475180098004-ca77a66827be"),
    alt: "Model in an oversized patterned knit sweater by a lake",
  },
];

const wholeDollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const withCents = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

/** Formats a price in cents: "$2,450" for whole dollars, "$19.99" otherwise, so
 * the shown price always matches what Checkout charges. */
export const formatPrice = (cents: number) =>
  (cents % 100 === 0 ? wholeDollars : withCents).format(cents / 100);

/** /about — the house story. Images reuse frames already on the storefront. */
export const about = {
  hero: {
    kicker: "The House",
    title: "About Atelier",
    body: "Considered clothing and accessories, made in small runs by the workshops we know by name.",
    image: unsplash("1445205170230-053b83016050", 2400, 1350),
    alt: "Warm-lit boutique rail of coats and knitwear",
    focus: "50% 50%",
  },
  intro: {
    title: "Made slowly. Made to be kept.",
    body: [
      "Atelier began with a simple preference: fewer pieces, made better, by people we could visit. We still work that way. Every coat, knit and bag is cut in small runs, so nothing is made in quantities no one will wear.",
      "We would rather sell you one jacket you keep for a decade than three you replace by spring. That shapes everything we make: the cloth we choose, the way seams are finished, the care each piece is made to withstand.",
    ],
  },
  principles: [
    {
      title: "Small runs",
      body: "Each style is made in limited numbers. When a piece sells out, it may not return in the same cloth.",
    },
    {
      title: "Workshops we know by name",
      body: "From Florentine tanneries to the mills of northern Portugal, we work beside the same makers season after season.",
    },
    {
      title: "Made to be kept",
      body: "Durable materials, honest construction and in-house alterations, so a piece can change with you.",
    },
  ],
  workshops: {
    kicker: "The workshops",
    title: "Where the work happens",
    body: "Our makers set the pace. Leather is cut and stitched in Florence, wool and cotton are woven and knitted in northern Portugal, and every piece is checked by hand before it reaches you. We visit each workshop through the year, and the collections take shape at their tables as much as ours.",
    image: unsplash("1558769132-cb1aea458c5e", 1400, 1750),
    alt: "Neutral knitwear and cardigans hanging on a wooden rail beside dried pampas grass",
  },
};
