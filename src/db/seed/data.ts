// Initial catalog, formerly hard-coded in src/lib/catalog.ts.
// Prices are in cents. Products are listed newest first; the seed spaces their
// `createdAt` so "New arrivals" (ordered by createdAt desc) keeps this order.

const unsplash = (id: string) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&h=1500&q=80`;

export const categoryData = [
  { slug: "outerwear", name: "Outerwear" },
  { slug: "knitwear", name: "Knitwear" },
  { slug: "jersey", name: "Jersey" },
  { slug: "bags", name: "Bags" },
  { slug: "trousers", name: "Trousers" },
  { slug: "eyewear", name: "Eyewear" },
  { slug: "shoes", name: "Shoes" },
  { slug: "jewellery", name: "Jewellery" },
] as const;

type CategorySlug = (typeof categoryData)[number]["slug"];

export type SeedProduct = {
  slug: string;
  name: string;
  category: CategorySlug;
  priceCents: number;
  compareAtPriceCents?: number;
  colors: number;
  badge?: "New" | "Sale" | "Limited";
  imageUrl: string;
  description: string;
  details: string[];
  stock: number;
};

export const productData: SeedProduct[] = [
  {
    slug: "top-handle-bag",
    name: "Structured Top-Handle Bag",
    category: "bags",
    priceCents: 245000,
    colors: 3,
    badge: "New",
    imageUrl: unsplash("1584917865442-de89df76afd3"),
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
  {
    slug: "leather-biker-jacket",
    name: "Leather Biker Jacket",
    category: "outerwear",
    priceCents: 189000,
    colors: 2,
    badge: "New",
    imageUrl: unsplash("1551028719-00167b16eac5"),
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
  {
    slug: "round-metal-sunglasses",
    name: "Round Metal Sunglasses",
    category: "eyewear",
    priceCents: 42000,
    colors: 2,
    imageUrl: unsplash("1511499767150-a48a237f0083"),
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
  {
    slug: "tapered-satin-trouser",
    name: "Tapered Satin Trouser",
    category: "trousers",
    priceCents: 72000,
    compareAtPriceCents: 96000,
    colors: 2,
    badge: "Sale",
    imageUrl: unsplash("1594633312681-425c7b97ccd1"),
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
  {
    slug: "printed-stiletto-pump",
    name: "Printed Stiletto Pump",
    category: "shoes",
    priceCents: 89000,
    colors: 1,
    badge: "Limited",
    imageUrl: unsplash("1543163521-1bf539c55dd2"),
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
  {
    slug: "crystal-drop-earrings",
    name: "Crystal Drop Earrings",
    category: "jewellery",
    priceCents: 56000,
    colors: 1,
    imageUrl: unsplash("1535632066927-ab7c9ab60908"),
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
  {
    slug: "leather-derby",
    name: "Polished Leather Derby",
    category: "shoes",
    priceCents: 76000,
    colors: 2,
    imageUrl: unsplash("1614252235316-8c857d38b5f4"),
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
  {
    slug: "organic-cotton-tee",
    name: "Organic Cotton Tee",
    category: "jersey",
    priceCents: 19000,
    colors: 5,
    imageUrl: unsplash("1521572163474-6864f9cf17ab"),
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
  {
    slug: "satin-bomber-jacket",
    name: "Washed Satin Bomber",
    category: "outerwear",
    priceCents: 98000,
    colors: 3,
    imageUrl: unsplash("1591047139829-d91aecb6caea"),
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
  {
    slug: "fringed-knit-poncho",
    name: "Fringed Cotton Knit Poncho",
    category: "knitwear",
    priceCents: 64000,
    colors: 2,
    imageUrl: unsplash("1434389677669-e08b4cac3105"),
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
];
