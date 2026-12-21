import { mapCampaignRow, type Campaign } from "../lib/campaign";
import { matchesQuery } from "../lib/category-browse";
import { fixtureCategories, fixtureFeed, fixtureStores, fixtureSubcategories } from "./fixtures";
import type { DataSource } from "./source";
import { mapCategory, mapStore, mapSubcategory, sortCategories } from "./types";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
let feed: Campaign[] | null = null;
const all = () => (feed ??= fixtureFeed().map(mapCampaignRow));

export const fixtureSource: DataSource = {
  async feed() {
    await wait(250);
    return all();
  },
  async categories() {
    return sortCategories(fixtureCategories.map(mapCategory));
  },
  async subcategories() {
    return fixtureSubcategories.map(mapSubcategory);
  },
  async stores() {
    return fixtureStores.map(mapStore);
  },
  async store(slug) {
    const row = fixtureStores.find((s) => s.slug === slug);
    return row ? mapStore(row) : null;
  },
  async deal(id) {
    await wait(150);
    return all().find((c) => c.id === id) ?? null;
  },
  async search(terms) {
    await wait(200);
    const items = all().filter((c) => terms.some((t) => matchesQuery(c.title, t))).map((c) => ({ ...c, searchTier: 3 }));
    return { items, corrected: null };
  },
  async byIds(ids) {
    return all().filter((c) => ids.includes(c.id));
  },
  async storeDeals(storeId) {
    const store = fixtureStores.find((s) => s.id === storeId);
    return all().filter((c) => c.storeSlug === store?.slug);
  },
};
