// Shared storefront links, so the header and footer always point at the same routes.

/** `hidden` marks a link whose page isn't built yet: it is kept here but not rendered. */
export type NavLink = { href: string; label: string; hidden?: true };

/** Drops links whose pages don't exist yet. */
export const visibleLinks = (links: NavLink[]) => links.filter((l) => !l.hidden);

/** Shop categories, in header order. */
export const shopNav: NavLink[] = [
  { href: "/collections/new", label: "New In" },
  { href: "/collections/women", label: "Women" },
  { href: "/collections/men", label: "Men" },
  { href: "/collections/bags", label: "Bags" },
  { href: "/collections/shoes", label: "Shoes" },
];

export const journalLink: NavLink = { href: "/journal", label: "Journal", hidden: true };
export const storesLink: NavLink = { href: "/stores", label: "Stores", hidden: true };
export const accountLink: NavLink = { href: "/account", label: "Account" };
export const aboutLink: NavLink = { href: "/about", label: "About Atelier" };

/** The header's primary navigation. */
export const primaryNav: NavLink[] = visibleLinks([...shopNav, journalLink]);
