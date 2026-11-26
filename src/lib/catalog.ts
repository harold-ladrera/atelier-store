// Sample storefront content for the homepage. Replace with database-backed
// queries once the catalog schema exists.

export type Product = {
  slug: string;
  name: string;
  category: string;
  price: number;
  compareAtPrice?: number;
  colors: number;
  badge?: "New" | "Sale" | "Limited";
  image: string;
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
  },
  "satin-bomber-jacket": {
    slug: "satin-bomber-jacket",
    name: "Washed Satin Bomber",
    category: "Outerwear",
    price: 980,
    colors: 3,
    image: product("1591047139829-d91aecb6caea"),
  },
  "fringed-knit-poncho": {
    slug: "fringed-knit-poncho",
    name: "Fringed Cotton Knit Poncho",
    category: "Knitwear",
    price: 640,
    colors: 2,
    image: product("1434389677669-e08b4cac3105"),
  },
  "organic-cotton-tee": {
    slug: "organic-cotton-tee",
    name: "Organic Cotton Tee",
    category: "Jersey",
    price: 190,
    colors: 5,
    image: product("1521572163474-6864f9cf17ab"),
  },
  "top-handle-bag": {
    slug: "top-handle-bag",
    name: "Structured Top-Handle Bag",
    category: "Bags",
    price: 2450,
    colors: 3,
    badge: "New",
    image: product("1584917865442-de89df76afd3"),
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
  },
  "round-metal-sunglasses": {
    slug: "round-metal-sunglasses",
    name: "Round Metal Sunglasses",
    category: "Eyewear",
    price: 420,
    colors: 2,
    image: product("1511499767150-a48a237f0083"),
  },
  "printed-stiletto-pump": {
    slug: "printed-stiletto-pump",
    name: "Printed Stiletto Pump",
    category: "Shoes",
    price: 890,
    colors: 1,
    badge: "Limited",
    image: product("1543163521-1bf539c55dd2"),
  },
  "leather-derby": {
    slug: "leather-derby",
    name: "Polished Leather Derby",
    category: "Shoes",
    price: 760,
    colors: 2,
    image: product("1614252235316-8c857d38b5f4"),
  },
  "crystal-drop-earrings": {
    slug: "crystal-drop-earrings",
    name: "Crystal Drop Earrings",
    category: "Jewellery",
    price: 560,
    colors: 1,
    image: product("1535632066927-ab7c9ab60908"),
  },
};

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
