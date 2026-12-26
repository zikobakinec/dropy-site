// Other stores' prices for the test data: each product of the compared shelves
// is sold by its deal's own store and by three made-up ones. Never bundled
// into the production build (data/compare.ts).
import { COMPARED_SHELVES, shortDealId, type ComparedProduct } from "../lib/compare-list";
import type { DevicePriceRow } from "../lib/device-compare";
import type { CompareSource } from "./compare";
import type { CampaignRow } from "../lib/campaign";
import { fixtureFeed } from "./fixtures";

type Product = { key: string; shelf: string; name: string; deal: CampaignRow; rows: DevicePriceRow[] };

const OTHERS = ["Fındıq Store", "Çinar Online", "Lalə Market"];
const cents = (n: number) => Math.round(n * 100) / 100;

let made: Product[] | null = null;
function products(): Product[] {
  if (made) return made;
  const byKey = new Map<string, Product>();
  for (const deal of fixtureFeed()) {
    const shelf = deal.categories!.slug;
    const key = `f|${shelf}|${deal.title}`;
    if (!COMPARED_SHELVES.includes(shelf) || deal.price == null || byKey.has(key)) continue;
    const own = Number(deal.price);
    const row = (store: string, domain: string, price: number, url: string, stock: boolean | null): DevicePriceRow => ({
      product_key: key, asked: true, category: shelf === "market" ? "market" : shelf === "gozellik" ? "beauty" : "electronics", brand: "", model: deal.title, variant: "", color: null,
      store_name: store, store_domain: domain, store_logo_url: null, price_azn: price, old_price_azn: null, in_stock: stock, monthly_credit_azn: null, url,
      image_url: deal.image_url, checked_at: new Date().toISOString(), valid_until: null,
    });
    // Every other product is cheapest at the deal's own store.
    const step = byKey.size % 2 ? 1.1 : 0.9;
    byKey.set(key, {
      key, shelf, name: deal.title, deal,
      rows: [
        row(deal.stores!.name, "example.com", own, `deal:${deal.id}`, null),
        ...OTHERS.map((name, i) => row(name, `store${i}.example.com`, cents(own * (step + i * 0.05)), `https://store${i}.example.com/p/${deal.id}`, i === 2 ? null : true)),
      ],
    });
  }
  return (made = [...byKey.values()]);
}

const prices = (p: Product) => p.rows.map((r) => Number(r.price_azn));
const wait = () => new Promise((r) => setTimeout(r, 100));

export const compareFixture: CompareSource = {
  async list({ shelf, sub, text, page, pageSize }) {
    await wait();
    const q = text.toLocaleLowerCase("az");
    const hits = products().filter((p) => (!shelf || p.shelf === shelf) && (!sub || p.deal.subcategories?.slug === sub) && p.name.toLocaleLowerCase("az").includes(q));
    return hits.slice(page * pageSize, (page + 1) * pageSize).map((p): ComparedProduct => {
      const low = Math.min(...prices(p));
      return {
        key: p.key, name: p.name, label: "", stores: p.rows.length, low, difference: cents(Math.max(...prices(p)) - low),
        store: p.rows.find((r) => Number(r.price_azn) === low)!.store_name, logoUrl: null, imageUrl: p.deal.image_url, total: hits.length,
      };
    });
  },
  async stores() {
    return Object.fromEntries(products().map((p) => [shortDealId(p.deal.id), p.rows.length * (Number(p.deal.price) === Math.min(...prices(p)) ? -1 : 1)]));
  },
  async similar(dealId) {
    const all = fixtureFeed();
    const deal = all.find((d) => d.id === dealId);
    return all
      .filter((d) => deal && d.price != null && d.categories!.slug === deal.categories!.slug && d.stores!.slug !== deal.stores!.slug)
      .slice(0, 2)
      .map((d) => ({ url: `deal:${d.id}`, title: d.title, category: "electronics", store_name: d.stores!.name, store_logo_url: null, price_azn: d.price!, old_price_azn: d.old_price, image_url: d.image_url }));
  },
  phones: async () => [],
  async products(ask) {
    await wait();
    const p = products().find((x) => ("p_key" in ask ? x.key === ask.p_key : "p_campaign" in ask ? x.deal.id === ask.p_campaign : false));
    return p?.rows ?? [];
  },
  async offer(url) {
    const row = products().flatMap((p) => p.rows).find((r) => r.url === url);
    return row ? { url, title: row.model, price: Number(row.price_azn), storeName: row.store_name, imageUrl: row.image_url, inStock: row.in_stock, checkedAt: row.checked_at } : null;
  },
  missing: async () => [],
};
