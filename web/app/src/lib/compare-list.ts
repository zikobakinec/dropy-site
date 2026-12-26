// Copied from dropy-aqreqator apps/mobile/src/lib/compare-list.ts so the site compares
// exactly like the app. Keep the two in step when one changes.

/** One row of the compare_list RPC (migration 0212). */
export type ComparedRow = {
  key: string;
  shelf: string | null;
  name: string;
  /** The version: "8/256 GB · Wi-Fi", "" when there is one. */
  label: string;
  stores: number;
  low: number | string;
  high: number | string;
  store_name: string;
  store_logo_url: string | null;
  image_url: string | null;
  total: number;
};

/** One row of the similar_products RPC. */
export type SimilarRow = {
  /** "deal:<campaign id>" */
  url: string;
  title: string;
  category: string;
  store_name: string;
  store_logo_url: string | null;
  price_azn: number | string;
  old_price_azn: number | string | null;
  image_url: string | null;
};

export type ComparedProduct = {
  key: string;
  name: string;
  label: string;
  stores: number;
  low: number;
  /** Between the cheapest and the dearest store. */
  difference: number;
  store: string;
  logoUrl: string | null;
  imageUrl: string | null;
  /** How many products the whole answer has. */
  total: number;
};

export function mapComparedRow(r: ComparedRow): ComparedProduct {
  const low = Number(r.low);
  return {
    key: r.key,
    name: r.name,
    label: r.label,
    stores: r.stores,
    low,
    difference: Math.round((Number(r.high) - low) * 100) / 100,
    store: r.store_name,
    logoUrl: r.store_logo_url,
    imageUrl: r.image_url,
    total: r.total,
  };
}

/** The key of compared_deals(): the first ten digits of the deal's id. */
export const shortDealId = (id: string) => id.replace(/-/g, "").slice(0, 10);

/** The categories with other stores' prices, in the order of the list's chips. */
export const COMPARED_SHELVES = ["elektronika", "meiset-texnikasi", "market", "gozellik"];
