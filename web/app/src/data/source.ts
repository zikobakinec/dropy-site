// Where the data comes from: the live API (edge feed + Supabase REST), or the
// fixtures when VITE_DATA=fixtures. Every screen goes through this one object.
import { detailSelect, feedSelect, mapCampaignRow, type Campaign, type CampaignRow } from "../lib/campaign";
import { FEED_URL } from "./config";
import { ApiError, restGet } from "./rest";
import { mapCategory, mapStore, mapSubcategory, sortCategories, type Category, type CategoryRow, type Store, type StoreRow, type Subcategory, type SubcategoryRow } from "./types";

export interface DataSource {
  feed(): Promise<Campaign[]>;
  categories(): Promise<Category[]>;
  subcategories(): Promise<Subcategory[]>;
  stores(): Promise<Store[]>;
  store(slug: string): Promise<Store | null>;
  deal(id: string): Promise<Campaign | null>;
  /** Deals by id whether or not they have ended (the saved list shows ended ones too). */
  byIds(ids: string[]): Promise<Campaign[]>;
}

const STORE_SELECT = "id,slug,name,short_name,description,is_partner,followers_count,logo_url,website_url,online_only,address,categories(slug)";
const ID_CHUNK = 100;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (s: string) => UUID.test(s);

/** A select for Supabase REST: PostgREST rejects whitespace in it (HTTP 400), so drop it all. */
export const restSelect = (select: string) => select.replace(/\s+/g, "");

/** The edge feed as one JSON array; a download cut off mid-way is retried once. */
export async function fetchEdgeFeed(now: Date = new Date(), fetchImpl: typeof fetch = fetch): Promise<CampaignRow[]> {
  const url = `${FEED_URL}?select=${encodeURIComponent(feedSelect())}&cover=1`;
  for (let attempt = 1; ; attempt++) {
    const res = await fetchImpl(url, { signal: AbortSignal.timeout(25_000) });
    if (!res.ok) throw new ApiError(`feed: HTTP ${res.status}`, res.status);
    const text = await res.text();
    try {
      const rows = JSON.parse(text) as unknown;
      if (!Array.isArray(rows)) throw new ApiError("feed: gözlənilməz cavab");
      const nowMs = now.getTime();
      // The edge copy can be a few minutes old: drop what ended since.
      return (rows as CampaignRow[]).filter((r) => Date.parse(r.end_date) >= nowMs);
    } catch (error) {
      const body = text.trim();
      const cutOff = body === "" || (body.startsWith("[") && !body.endsWith("]"));
      if (cutOff && attempt < 2) continue;
      throw error;
    }
  }
}

const mappedFeeds = new WeakMap<CampaignRow[], Campaign[]>();
function mapShared(rows: CampaignRow[]): Campaign[] {
  let m = mappedFeeds.get(rows);
  if (!m) mappedFeeds.set(rows, (m = rows.map(mapCampaignRow)));
  return m;
}

/** Ended deals too: the saved list shows them. */
async function campaignsByIds(ids: string[]): Promise<CampaignRow[]> {
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += ID_CHUNK) chunks.push(ids.slice(i, i + ID_CHUNK));
  const pages = await Promise.all(
    chunks.map((chunk) =>
      restGet<CampaignRow[]>("campaigns", { select: restSelect(feedSelect()), id: `in.(${chunk.join(",")})` }),
    ),
  );
  return pages.flat();
}

const live: DataSource = {
  async feed() {
    return mapShared(await fetchEdgeFeed());
  },
  async categories() {
    const rows = await restGet<CategoryRow[]>("categories", { select: "id,slug,name_az,icon", order: "name_az" });
    return sortCategories(rows.map(mapCategory));
  },
  async subcategories() {
    const rows = await restGet<SubcategoryRow[]>("subcategories", { select: "id,slug,name_az,category_id", order: "name_az" });
    return rows.map(mapSubcategory);
  },
  async stores() {
    const rows = await restGet<StoreRow[]>("stores", { select: STORE_SELECT, order: "name" });
    return rows.map(mapStore);
  },
  async store(slug) {
    const rows = await restGet<StoreRow[]>("stores", { select: STORE_SELECT, slug: `eq.${slug}`, limit: "1" });
    return rows[0] ? mapStore(rows[0]) : null;
  },
  async deal(id) {
    if (!isUuid(id)) return null;
    const rows = await restGet<CampaignRow[]>("campaigns", { select: restSelect(detailSelect()), id: `eq.${id}`, limit: "1" });
    return rows[0] ? mapCampaignRow(rows[0]) : null;
  },
  async byIds(ids) {
    const valid = ids.filter(isUuid);
    return valid.length ? (await campaignsByIds(valid)).map(mapCampaignRow) : [];
  },
};

let fixtureSource: Promise<DataSource> | null = null;
function fixtures(): Promise<DataSource> {
  fixtureSource ??= import("./fixture-source").then((m) => m.fixtureSource);
  return fixtureSource;
}

/** The active source. In a production build USE_FIXTURES is the constant false, so the fixtures are never bundled in. */
// The test written out (not USE_FIXTURES) so the bundler drops the fixtures chunk from production builds.
export const source: DataSource = import.meta.env.VITE_DATA === "fixtures"
  ? {
      feed: () => fixtures().then((s) => s.feed()),
      categories: () => fixtures().then((s) => s.categories()),
      subcategories: () => fixtures().then((s) => s.subcategories()),
      stores: () => fixtures().then((s) => s.stores()),
      store: (slug) => fixtures().then((s) => s.store(slug)),
      deal: (id) => fixtures().then((s) => s.deal(id)),
      byIds: (ids) => fixtures().then((s) => s.byIds(ids)),
    }
  : live;
