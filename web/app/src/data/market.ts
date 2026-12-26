// Market catalog products (supermarket PDF catalogs, Bazarstore's product
// list). As in the app (apps/mobile/src/hooks/use-market-items.ts) they are
// never in the feed: counts come from market_overview(), products page by page
// from market_browse() (migration 0091).
import { formatPrice } from "../lib/format-price";
import { rpc } from "./rest";

export type MarketSort = "discount" | "price" | "ending";
export const MARKET_PAGE_SIZE = 40;

type MarketItemRow = {
  id: string;
  store_id: string;
  subcategory_slug: string | null;
  title: string;
  discount_type: string;
  discount_value: number | string | null;
  discount_label: string | null;
  price: number | string | null;
  old_price: number | string | null;
  end_date: string;
  image_url: string | null;
  source_url: string | null;
  catalog_page?: number | null;
  conditions: string | null;
};

export type MarketItem = {
  id: string;
  storeId: string;
  subcategorySlug?: string;
  title: string;
  price?: string;
  priceValue?: number;
  oldPrice?: string;
  discountPct?: number;
  /** "20%-dək endirim" for a whole-range promo with no single price. */
  rangeLabel?: string;
  conditions?: string;
  imageUrl?: string;
  /** The catalog PDF at this product's page, or the product page. */
  sourceUrl?: string;
  /** The leaflet's page it was read from; none for a product of the store's own site. */
  catalogPage?: number;
  endsAt: string;
};

export function mapMarketItem(row: MarketItemRow): MarketItem {
  const pct = row.discount_type === "percent" && row.discount_value != null ? Math.round(Number(row.discount_value)) : NaN;
  const price = formatPrice(row.price);
  return {
    id: row.id,
    storeId: row.store_id,
    subcategorySlug: row.subcategory_slug ?? undefined,
    title: row.title,
    price,
    priceValue: Number(row.price) > 0 ? Number(row.price) : undefined,
    oldPrice: formatPrice(row.old_price),
    discountPct: Number.isFinite(pct) && pct > 0 ? pct : undefined,
    rangeLabel: !price && row.discount_label && !row.discount_label.includes("→") ? row.discount_label : undefined,
    conditions: row.conditions?.trim() || undefined,
    imageUrl: row.image_url ?? undefined,
    sourceUrl: row.source_url ?? undefined,
    catalogPage: row.catalog_page ?? undefined,
    endsAt: row.end_date,
  };
}

type CountRow = { store_id: string; subcategory_id: string | null; subcategory_slug: string | null; items: number | string };

export type MarketOverview = {
  total: number;
  /** store id → live products */
  byStore: Map<string, number>;
  /** subcategory slug → { id, count } */
  bySub: Map<string, { id: string | null; count: number }>;
};

export function summarize(rows: CountRow[]): MarketOverview {
  const byStore = new Map<string, number>();
  const bySub = new Map<string, { id: string | null; count: number }>();
  let total = 0;
  for (const r of rows) {
    const n = Number(r.items);
    if (!Number.isFinite(n) || n <= 0) continue;
    total += n;
    byStore.set(r.store_id, (byStore.get(r.store_id) ?? 0) + n);
    const slug = r.subcategory_slug ?? "market-diger";
    const e = bySub.get(slug) ?? { id: r.subcategory_id, count: 0 };
    e.count += n;
    bySub.set(slug, e);
  }
  return { total, byStore, bySub };
}

const OFF = import.meta.env.VITE_DATA === "fixtures";

export async function marketOverview(): Promise<MarketOverview> {
  if (OFF) return summarize([]);
  return summarize(await rpc<CountRow[]>("market_overview", {}));
}

export async function marketBrowse(p: { storeId: string | null; subcategoryId: string | null; sort: MarketSort; page: number; query?: string }): Promise<MarketItem[]> {
  if (OFF) return [];
  const rows = await rpc<MarketItemRow[]>("market_browse", {
    p_store_id: p.storeId,
    p_subcategory_id: p.subcategoryId,
    p_sort: p.sort,
    p_query: p.query || null,
    p_page: p.page,
    p_page_size: MARKET_PAGE_SIZE,
  });
  return rows.map(mapMarketItem);
}
