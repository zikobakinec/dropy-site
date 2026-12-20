// The home page rows, built from the one shared feed. "Bitmək üzrə" uses the
// app's endingSoon() window; every row lets stores take turns (the app's
// pickAcrossStores) so one big catalog never fills a whole row.
import { discountPercent, endingSoon, type Campaign } from "./campaign";
import { pickAcrossStores } from "./store-diversity";
import { relevanceScore } from "./search-ranking";
import { addedAt } from "./search-sort";

export const ROW_SIZE = 16;

export function biggestDiscounts(deals: Campaign[], n = ROW_SIZE): Campaign[] {
  const withPercent = deals.filter((c) => discountPercent(c) > 0 && c.imageUrl);
  withPercent.sort((a, b) => discountPercent(b) - discountPercent(a));
  return pickAcrossStores(withPercent, n);
}

export function endingSoonRow(deals: Campaign[], now: number = Date.now(), n = ROW_SIZE): Campaign[] {
  const ending = deals.filter((c) => endingSoon(c, now));
  ending.sort((a, b) => Date.parse(a.endsAt) - Date.parse(b.endsAt));
  return pickAcrossStores(ending, n);
}

export function newestRow(deals: Campaign[], n = ROW_SIZE): Campaign[] {
  const sorted = [...deals].sort((a, b) => addedAt(b) - addedAt(a));
  return pickAcrossStores(sorted, n);
}

/** Store-flagged featured deals first; topped up with the best-scoring deals that have a photo. */
export function featuredRow(deals: Campaign[], now: number = Date.now(), n = 6): Campaign[] {
  const featured = pickAcrossStores(deals.filter((c) => c.featured && c.imageUrl), n);
  if (featured.length >= n) return featured;
  const taken = new Set(featured.map((c) => c.id));
  const rest = deals
    .filter((c) => !taken.has(c.id) && c.imageUrl)
    .map((c) => ({ c, s: relevanceScore(c, now) }))
    .sort((a, b) => b.s - a.s)
    .map((x) => x.c);
  return [...featured, ...pickAcrossStores(rest, n - featured.length)];
}

/** Active deal count per category slug. */
export function countByCategory(deals: Campaign[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const c of deals) counts.set(c.category, (counts.get(c.category) ?? 0) + 1);
  return counts;
}

/** Stores with the most active deals, for the logo band. */
export function busiestStores(deals: Campaign[], n = 18): { slug: string; name: string; logoUrl?: string; count: number }[] {
  const by = new Map<string, { slug: string; name: string; logoUrl?: string; count: number }>();
  for (const c of deals) {
    if (!c.store) continue;
    const e = by.get(c.storeSlug) ?? { slug: c.storeSlug, name: c.store.name, logoUrl: c.store.logoUrl, count: 0 };
    e.count += 1;
    by.set(c.storeSlug, e);
  }
  return [...by.values()].sort((a, b) => b.count - a.count).slice(0, n);
}
