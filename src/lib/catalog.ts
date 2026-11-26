// Sample storefront content for the homepage and product pages. Replace with
// database-backed queries once the catalog schema exists.

export type Product = {
  slug: string;
  name: string;
  category: string;
  price: number;
  compareAtPrice?: number;
  colors: number;
  badge?: "New" | "Sale" | "Limited";
  image: string;
  description: string;
  details: string[];
  /** Units available across all sizes and colours; 0 means sold out. */
  stock: number;
};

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

const product = (id: string) => unsplash(id, 1200, 1500); // 4:5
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

export const products: Record<string, Product> = {
  "leather-biker-jacket": {
    slug: "leather-biker-jacket",
    name: "Leather Biker Jacket",
    category: "Outerwear",
    price: 1890,
    colors: 2,
    badge: "New",
    image: product("1551028719-00167b16eac5"),
    description:
      "Cut from supple lambskin with a softly broken-in hand, this biker keeps the classic asymmetric zip and notched lapels but trims the volume for a closer, cleaner line.",
    details: [
      "100% lambskin leather; cupro lining",
      "Asymmetric front zip with antiqued brass hardware",
      "Zipped cuffs and three zip pockets",
      "Made in Italy",
    ],
    stock: 6,
  },
  "satin-bomber-jacket": {
    slug: "satin-bomber-jacket",
    name: "Washed Satin Bomber",
    category: "Outerwear",
    price: 980,
    colors: 3,
    image: product("1591047139829-d91aecb6caea"),
    description:
      "A lightweight bomber in garment-washed satin with a gentle sheen. Ribbed trims and a relaxed body make it an easy layer over knitwear or a simple tee.",
    details: [
      "100% polyamide satin; lightly padded",
      "Rib-knit collar, cuffs and hem",
      "Two welt pockets and an interior zip pocket",
      "Made in Portugal",
    ],
    stock: 14,
  },
  "fringed-knit-poncho": {
    slug: "fringed-knit-poncho",
    name: "Fringed Cotton Knit Poncho",
    category: "Knitwear",
    price: 640,
    colors: 2,
    image: product("1434389677669-e08b4cac3105"),
    description:
      "An open-knit cotton poncho finished with hand-knotted fringe. It drapes loosely over the shoulders and folds small enough to carry for cooler evenings.",
    details: [
      "100% organic cotton",
      "Hand-knotted fringe hem",
      "One size; relaxed drape",
      "Made in Portugal",
    ],
    stock: 3,
  },
  "organic-cotton-tee": {
    slug: "organic-cotton-tee",
    name: "Organic Cotton Tee",
    category: "Jersey",
    price: 190,
    colors: 5,
    image: product("1521572163474-6864f9cf17ab"),
    description:
      "Our everyday tee in a mid-weight organic cotton jersey that softens with every wash. A straight, slightly boxy cut with a narrow ribbed neckline.",
    details: [
      "100% organic cotton jersey, 200 gsm",
      "Ribbed crew neck",
      "Straight, relaxed fit",
      "Made in Portugal",
    ],
    stock: 42,
  },
  "top-handle-bag": {
    slug: "top-handle-bag",
    name: "Structured Top-Handle Bag",
    category: "Bags",
    price: 2450,
    colors: 3,
    badge: "New",
    image: product("1584917865442-de89df76afd3"),
    description:
      "A structured top-handle bag in smooth calf leather, with a single rolled handle and a detachable strap for wearing across the body.",
    details: [
      "Smooth calf leather; suede lining",
      "Magnetic flap closure",
      "Detachable, adjustable shoulder strap",
      "Made in Florence, Italy",
    ],
    stock: 8,
  },
  "tapered-satin-trouser": {
    slug: "tapered-satin-trouser",
    name: "Tapered Satin Trouser",
    category: "Trousers",
    price: 720,
    compareAtPrice: 960,
    colors: 2,
    badge: "Sale",
    image: product("1594633312681-425c7b97ccd1"),
    description:
      "A fluid satin trouser with a high rise and a gently tapered leg. An elasticated back waist keeps it comfortable from day into evening.",
    details: [
      "100% triacetate satin",
      "Concealed front fastening; elasticated back waist",
      "Side seam pockets",
      "Made in Italy",
    ],
    stock: 5,
  },
  "round-metal-sunglasses": {
    slug: "round-metal-sunglasses",
    name: "Round Metal Sunglasses",
    category: "Eyewear",
    price: 420,
    colors: 2,
    image: product("1511499767150-a48a237f0083"),
    description:
      "Fine round frames in brushed metal with adjustable nose pads and gradient lenses. Light enough to forget you are wearing them.",
    details: [
      "Brushed stainless steel frame",
      "Gradient lenses with 100% UV protection",
      "Adjustable nose pads",
      "Supplied with a leather case",
    ],
    stock: 11,
  },
  "printed-stiletto-pump": {
    slug: "printed-stiletto-pump",
    name: "Printed Stiletto Pump",
    category: "Shoes",
    price: 890,
    colors: 1,
    badge: "Limited",
    image: product("1543163521-1bf539c55dd2"),
    description:
      "A pointed-toe stiletto pump in printed leather, set on a slender 95mm heel. Produced in a limited run for the season.",
    details: [
      "Printed calf leather upper; leather sole",
      "95mm stiletto heel",
      "Padded leather insole",
      "Made in Italy",
    ],
    stock: 2,
  },
  "leather-derby": {
    slug: "leather-derby",
    name: "Polished Leather Derby",
    category: "Shoes",
    price: 760,
    colors: 2,
    image: product("1614252235316-8c857d38b5f4"),
    description:
      "A polished leather derby built on a rounded last with a hard-wearing rubber sole. Goodyear-welted, so it can be resoled for years to come.",
    details: [
      "Polished calf leather upper",
      "Goodyear-welted rubber sole",
      "Leather lining",
      "Made in Portugal",
    ],
    stock: 9,
  },
  "crystal-drop-earrings": {
    slug: "crystal-drop-earrings",
    name: "Crystal Drop Earrings",
    category: "Jewellery",
    price: 560,
    colors: 1,
    image: product("1535632066927-ab7c9ab60908"),
    description:
      "Faceted crystal drops suspended from fine gold-plated hooks. They catch the light with every movement.",
    details: [
      "Gold-plated brass; glass crystal",
      "Hook fastening",
      "Drop length 5cm",
      "Sold as a pair",
    ],
    stock: 0,
  },
};

export const getProduct = (slug: string): Product | undefined =>
  Object.hasOwn(products, slug) ? products[slug] : undefined;

/** Same-category pieces first, then the rest of the catalog, excluding `slug`. */
export function getRelatedProducts(slug: string, limit = 4): Product[] {
  const category = getProduct(slug)?.category;
  const others = Object.values(products).filter((p) => p.slug !== slug);
  return [
    ...others.filter((p) => p.category === category),
    ...others.filter((p) => p.category !== category),
  ].slice(0, limit);
}

export type StockState = "in-stock" | "low-stock" | "sold-out";

const LOW_STOCK_THRESHOLD = 3;

export function stockStatus(stock: number): { state: StockState; label: string } {
  if (stock <= 0) return { state: "sold-out", label: "Sold out" };
  if (stock <= LOW_STOCK_THRESHOLD) return { state: "low-stock", label: `Only ${stock} left` };
  return { state: "in-stock", label: "In stock" };
}

const pick = (...slugs: (keyof typeof products)[]) =>
  slugs.map((slug) => products[slug]);

export const newArrivals = pick(
  "top-handle-bag",
  "leather-biker-jacket",
  "round-metal-sunglasses",
  "tapered-satin-trouser",
  "printed-stiletto-pump",
  "crystal-drop-earrings",
  "leather-derby",
  "organic-cotton-tee",
);

export const featuredEdit = {
  kicker: "The Layering Edit",
  title: "Built for the in-between",
  body: "Supple leather, washed satin and open knits — pieces cut to sit over one another as the weather turns.",
  image: unsplash("1558769132-cb1aea458c5e", 1400, 1750),
  alt: "Neutral knitwear and cardigans hanging on a wooden rail beside dried pampas grass",
  products: pick(
    "leather-biker-jacket",
    "satin-bomber-jacket",
    "fringed-knit-poncho",
    "organic-cotton-tee",
  ),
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

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export const formatPrice = (value: number) => currency.format(value);
