// Initial catalog, formerly hard-coded in src/lib/catalog.ts.
// Prices are in cents. Products are listed newest first; the seed spaces their
// `createdAt` so "New arrivals" (ordered by createdAt desc) keeps this order.

const unsplash = (id: string) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&h=1500&q=80`;

export const categoryData = [
  { slug: "women", name: "Women" },
  { slug: "men", name: "Men" },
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
  // Women and Men collections. Listed last, so they sit behind the pieces above
  // in "New arrivals".
  {
    slug: "embroidered-cotton-blouse",
    name: "Embroidered Cotton Blouse",
    category: "women",
    priceCents: 34500,
    colors: 1,
    imageUrl: unsplash("1564257631407-4deb1f99d992"),
    description:
      "A short-sleeved cotton voile blouse hand-embroidered with wild flowers across the front. Cut loose enough to tie at the waist or wear tucked in.",
    details: [
      "100% cotton voile",
      "Hand embroidery in silk thread",
      "Mother-of-pearl buttons",
      "Made in Portugal",
    ],
    stock: 12,
  },
  {
    slug: "floral-silk-wrap-dress",
    name: "Floral Silk Wrap Dress",
    category: "women",
    priceCents: 68000,
    compareAtPriceCents: 92000,
    colors: 2,
    badge: "Sale",
    imageUrl: unsplash("1496747611176-843222e1e57c"),
    description:
      "A true wrap dress in printed silk crêpe de chine, with flutter sleeves and a long tie waist. The bias-cut skirt moves with every step.",
    details: [
      "100% silk crêpe de chine",
      "Wrap front with self-tie waist",
      "Flutter sleeves; midi length",
      "Made in Italy",
    ],
    stock: 7,
  },
  {
    slug: "corduroy-shirt-dress",
    name: "Corduroy Shirt Dress",
    category: "women",
    priceCents: 52000,
    colors: 3,
    imageUrl: unsplash("1585487000160-6ebcfceb0d03"),
    description:
      "A gathered midi shirt dress in fine-wale cotton corduroy, with a band collar and a half-placket. Easy over boots now, with knitwear later.",
    details: [
      "100% cotton needlecord",
      "Band collar; half-button placket",
      "Gathered skirt with side pockets",
      "Made in Portugal",
    ],
    stock: 10,
  },
  {
    slug: "off-shoulder-cotton-dress",
    name: "Off-Shoulder Cotton Dress",
    category: "women",
    priceCents: 39000,
    colors: 1,
    imageUrl: unsplash("1515372039744-b8f02a3ae446"),
    description:
      "A tiered mini dress in crisp white cotton, with a ruffled off-shoulder neckline held by a soft elastic edge.",
    details: [
      "100% cotton poplin; cotton lining",
      "Elasticated off-shoulder neckline",
      "Tiered skirt",
      "Made in Portugal",
    ],
    stock: 2,
  },
  {
    slug: "washed-denim-shirt-dress",
    name: "Washed Denim Shirt Dress",
    category: "women",
    priceCents: 42000,
    colors: 1,
    imageUrl: unsplash("1591369822096-ffd140ec948f"),
    description:
      "A short-sleeved shirt dress in light, stone-washed denim, with flap chest pockets, a fitted waist and a full skirt.",
    details: [
      "100% cotton denim, 6oz",
      "Snap-button front",
      "Two flap chest pockets",
      "Made in Portugal",
    ],
    stock: 9,
  },
  {
    slug: "silk-faille-evening-gown",
    name: "Silk Faille Evening Gown",
    category: "women",
    priceCents: 265000,
    colors: 1,
    badge: "Limited",
    imageUrl: unsplash("1595777457583-95e059d581b8"),
    description:
      "A floor-length gown in scarlet silk faille, with a high halter neck and a full circle skirt. Made in a run of twenty for the season.",
    details: [
      "100% silk faille; silk habotai lining",
      "Halter neck with concealed back zip",
      "Full circle skirt",
      "Made in Italy",
    ],
    stock: 3,
  },
  {
    slug: "navy-wool-suit",
    name: "Navy Wool Suit",
    category: "men",
    priceCents: 189000,
    colors: 2,
    imageUrl: unsplash("1617137968427-85924c800a22"),
    description:
      "A two-piece suit in midnight-navy wool, half-canvassed with a soft shoulder and a slim, flat-front trouser. Tailored enough for a wedding, easy enough for every day.",
    details: [
      "100% Super 110s wool; cupro lining",
      "Half-canvas construction",
      "Two-button jacket; flat-front trouser",
      "Made in Italy",
    ],
    stock: 6,
  },
  {
    slug: "cotton-poplin-shirt",
    name: "Cotton Poplin Shirt",
    category: "men",
    priceCents: 26000,
    colors: 3,
    imageUrl: unsplash("1602810318383-e386cc2a3ccf"),
    description:
      "A crisp two-ply poplin shirt with a semi-spread collar and single-button cuffs. Cut slim through the body without pulling across the chest.",
    details: [
      "100% two-ply cotton poplin",
      "Semi-spread collar",
      "Mother-of-pearl buttons",
      "Made in Portugal",
    ],
    stock: 30,
  },
  {
    slug: "suede-trucker-jacket",
    name: "Suede Trucker Jacket",
    category: "men",
    priceCents: 145000,
    colors: 1,
    imageUrl: unsplash("1617114919297-3c8ddb01f599"),
    description:
      "The classic trucker, recut in a soft tobacco goat suede. Two chest pockets, a shirt collar and a waist-length hem that sits well over jeans.",
    details: [
      "100% goat suede; cotton lining",
      "Press-stud front",
      "Two flap chest pockets",
      "Made in Spain",
    ],
    stock: 4,
  },
  {
    slug: "selvedge-straight-jean",
    name: "Selvedge Straight Jean",
    category: "men",
    priceCents: 32000,
    compareAtPriceCents: 42000,
    colors: 2,
    badge: "Sale",
    imageUrl: unsplash("1624378439575-d8705ad7ae80"),
    description:
      "A straight-leg jean in rinsed Japanese selvedge denim, with a mid rise and a clean five-pocket build that fades the more you wear it.",
    details: [
      "100% cotton selvedge denim, 13.5oz",
      "Button fly",
      "Straight leg; mid rise",
      "Made in Japan",
    ],
    stock: 15,
  },
  {
    slug: "cord-collar-denim-jacket",
    name: "Cord-Collar Denim Jacket",
    category: "men",
    priceCents: 58000,
    colors: 1,
    badge: "Limited",
    imageUrl: unsplash("1611312449408-fcece27cdbb7"),
    description:
      "A raw indigo denim jacket with a contrast corduroy collar and a blanket-lined body for colder mornings. A limited run.",
    details: [
      "100% cotton raw denim; wool-blend blanket lining",
      "Corduroy collar",
      "Two flap chest pockets",
      "Made in Japan",
    ],
    stock: 0,
  },
  {
    slug: "unstructured-cotton-blazer",
    name: "Unstructured Cotton Blazer",
    category: "men",
    priceCents: 98000,
    colors: 2,
    imageUrl: unsplash("1593030761757-71fae45fa0e7"),
    description:
      "An unlined, unstructured blazer in sand cotton twill. Patch pockets and a natural shoulder make it as easy over a tee as with a shirt and tie.",
    details: [
      "100% cotton twill; unlined",
      "Natural shoulder; patch pockets",
      "Two-button front",
      "Made in Italy",
    ],
    stock: 8,
  },
];
