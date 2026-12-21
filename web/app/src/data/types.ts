export type CategoryRow = { id: string; slug: string; name_az: string; icon: string | null };
export type SubcategoryRow = { id: string; slug: string; name_az: string; category_id: string };
export type StoreRow = {
  id: string;
  slug: string;
  name: string;
  short_name: string;
  description: string | null;
  is_partner: boolean;
  followers_count: number;
  logo_url: string | null;
  website_url?: string | null;
  online_only?: boolean;
  address?: string | null;
  categories: { slug: string } | null;
};

export type Category = { id: string; slug: string; name: string; icon: string };
export type Subcategory = { id: string; slug: string; name: string; categoryId: string };
export type Store = {
  id: string;
  slug: string;
  name: string;
  short: string;
  description: string;
  partner: boolean;
  followers: number;
  logoUrl?: string;
  websiteUrl?: string;
  onlineOnly: boolean;
  address?: string;
  categorySlug: string;
};

export function mapCategory(row: CategoryRow): Category {
  return { id: row.id, slug: row.slug, name: row.name_az, icon: row.icon ?? "ShoppingCart" };
}
export function mapSubcategory(row: SubcategoryRow): Subcategory {
  return { id: row.id, slug: row.slug, name: row.name_az, categoryId: row.category_id };
}
export function mapStore(row: StoreRow): Store {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    short: row.short_name,
    description: row.description ?? "",
    partner: row.is_partner,
    followers: row.followers_count,
    logoUrl: row.logo_url ?? undefined,
    websiteUrl: row.website_url ?? undefined,
    onlineOnly: row.online_only ?? false,
    address: row.address ?? undefined,
    categorySlug: row.categories?.slug ?? "",
  };
}

/** "Digər" is a catch-all: last, wherever it falls alphabetically (as in the app). */
// Owner 2026-12-21: the main verticals first, in this order; the rest by name, "Digər" last.
export const CATEGORY_PRIORITY = ["market", "elektronika", "geyim", "ev-ve-bag", "gozellik", "meiset-texnikasi", "restoran"];

export function sortCategories(list: Category[]): Category[] {
  const rank = (slug: string) => {
    if (slug === "diger") return Number.MAX_SAFE_INTEGER;
    const i = CATEGORY_PRIORITY.indexOf(slug);
    return i === -1 ? CATEGORY_PRIORITY.length : i;
  };
  return [...list].sort((a, b) => rank(a.slug) - rank(b.slug) || a.name.localeCompare(b.name, "az"));
}
