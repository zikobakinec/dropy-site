// Other stores' prices for the same product («Harada ucuzdur»): the same
// database answers as the app (dropy-aqreqator migrations 0186, 0189, 0210
// and 0212). Fixtures have their own small set, so the tests see these parts too.
import { mapComparedRow, type ComparedProduct, type ComparedRow, type SimilarRow } from "../lib/compare-list";
import type { CompareCategory, DevicePriceRow } from "../lib/device-compare";
import type { PhonePriceRow } from "../lib/phone-compare";
import { rpc } from "./rest";

export type CompareAsk = { shelf: string | null; sub: string | null; text: string; page: number; pageSize: number };
/** One product: a deal's, the one a text names, or a known one. */
export type ProductAsk = { p_campaign: string } | { p_text: string } | { p_key: string };

/** One store's product from the price lists (offer_page): what a market's own product page shows. */
export type OfferPage = {
  url: string;
  title: string;
  category?: "phone" | CompareCategory;
  price: number;
  oldPrice?: number | null;
  /** null = the store's site doesn't show stock. */
  inStock?: boolean | null;
  imageUrl?: string | null;
  imageUrls?: string[] | null;
  details?: string | null;
  checkedAt: string;
  storeSlug?: string | null;
  storeName: string;
  storeLogoUrl?: string | null;
};

export interface CompareSource {
  list(ask: CompareAsk): Promise<ComparedProduct[]>;
  /** First ten digits of a deal's id → how many stores sell the product; below zero: this deal is the cheapest. */
  stores(): Promise<Record<string, number>>;
  similar(dealId: string): Promise<SimilarRow[]>;
  phones(text: string): Promise<PhonePriceRow[]>;
  products(ask: ProductAsk): Promise<DevicePriceRow[]>;
  offer(url: string): Promise<OfferPage | null>;
  /** Stores that are usually compared and are not now: their prices are too old. */
  missing(): Promise<string[]>;
}

const live: CompareSource = {
  async list({ shelf, sub, text, page, pageSize }) {
    const rows = await rpc<ComparedRow[] | null>("compare_list", { p_shelf: shelf, p_sub: sub, p_text: text || null, p_offset: page * pageSize, p_limit: pageSize });
    return (rows ?? []).map(mapComparedRow);
  },
  stores: async () => (await rpc<Record<string, number> | null>("compared_deals", {})) ?? {},
  similar: async (dealId) => (await rpc<SimilarRow[] | null>("similar_products", { p_campaign: dealId })) ?? [],
  phones: async (text) => (await rpc<PhonePriceRow[] | null>("phone_prices", { p_text: text })) ?? [],
  products: async (ask) => (await rpc<DevicePriceRow[] | null>("product_prices", ask)) ?? [],
  offer: (url) => rpc<OfferPage | null>("offer_page", { p_url: url }),
  missing: async () => (await rpc<string[] | null>("missing_price_stores", {})) ?? [],
};

const fixtures = () => import("./compare-fixture").then((m) => m.compareFixture);

// The test written out, as in data/source.ts: the bundler drops the fixtures from production builds.
export const compareSource: CompareSource = import.meta.env.VITE_DATA === "fixtures"
  ? {
      list: (ask) => fixtures().then((s) => s.list(ask)),
      stores: () => fixtures().then((s) => s.stores()),
      similar: (id) => fixtures().then((s) => s.similar(id)),
      phones: (text) => fixtures().then((s) => s.phones(text)),
      products: (ask) => fixtures().then((s) => s.products(ask)),
      offer: (url) => fixtures().then((s) => s.offer(url)),
      missing: () => fixtures().then((s) => s.missing()),
    }
  : live;
