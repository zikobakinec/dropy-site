// Copied from dropy-aqreqator apps/mobile/src/lib/search-ranking.ts so the site lists, sorts and
// searches exactly like the app. Keep the two in step when one changes.

import { pickAcrossStores } from "./store-diversity";

// "Ən uyğun" in Axtarış (2026-10-18). Without a typed query it used to be
// the feed's own order — newest first — so it looked identical to "Ən yeni",
// and one store's big batch (169 Baku Electronics products added at once)
// took every other slot. Now:
//  - no query: each campaign gets a score (discount, freshness, photo) and
//    stores take turns, each giving its best remaining campaign per round;
//  - typed query: the server's text relevance stays the order inside each
//    store, with the same store rotation.

const FRESH_DAYS = 14;
const DISCOUNT_CAP = 80;

type Rankable = { storeSlug: string; discount: number; startsAt: string; imageUrl?: string; priceValue?: number };

/**
 * Higher is better: the discount (capped), up to +20 for being new, +10 for a
 * photo. A priced product is also judged by what it saves in manat (owner,
 * 2026-12-21: Elektronika opened on a 1.99 ₼ "-80%" phone pouch): the
 * percentage counts up to 50, the saving up to +30, and a cheap item with a
 * huge percentage (an inflated "old price") drops back.
 */
export function relevanceScore(c: Rankable, now: number = Date.now()): number {
  const ageDays = Math.max(0, (now - Date.parse(c.startsAt)) / 86_400_000);
  const freshness = 20 * Math.max(0, 1 - ageDays / FRESH_DAYS);
  const photo = c.imageUrl ? 10 : 0;
  const price = c.priceValue;
  if (!price || price <= 0 || c.discount <= 0 || c.discount >= 100) return Math.min(c.discount, DISCOUNT_CAP) + freshness + photo;
  const saved = (price * c.discount) / (100 - c.discount);
  const saving = 30 * Math.min(1, Math.log10(1 + saved) / Math.log10(501));
  const cheapBigCut = price < 30 && c.discount >= 70 ? 25 : 0;
  const trinket = price < 5 ? 10 : 0;
  return Math.min(c.discount, 50) + saving + freshness + photo - cheapBigCut - trinket;
}

/** Browse order for "Ən uyğun" with no query: best first, stores in turn. */
export function rankForBrowse<T extends Rankable>(items: T[], now: number = Date.now()): T[] {
  const scored = items.map((item) => ({ item, score: relevanceScore(item, now) }));
  scored.sort((a, b) => b.score - a.score);
  return pickAcrossStores(
    scored.map((s) => s.item),
    items.length,
  );
}

/**
 * Search results keep the server's order. Items are grouped by the server's
 * match tier (title > category > keyword); stores take turns only inside one
 * tier, so a weak match never jumps ahead of a title match. Items without a
 * tier form one group (the old behaviour).
 */
export function rankSearchResults<T extends { storeSlug: string; searchTier?: number }>(items: T[]): T[] {
  const groups: T[][] = [];
  for (const item of items) {
    const last = groups[groups.length - 1];
    if (last && last[0]?.searchTier === item.searchTier) last.push(item);
    else groups.push([item]);
  }
  return groups.flatMap((g) => pickAcrossStores(g, g.length));
}

/** Tier given to a deal added because its store's name matched the query. */
export const STORE_NAME_TIER = 2.5;
export const MAX_STORE_DEALS = 60;

/**
 * Adds the deals of stores whose name matches the query (matchStoresByName)
 * to the server's results: after the title matches (tier 3), before category
 * and keyword matches. A deal the server ranked lower moves up into this group.
 */
export function mergeStoreDeals<T extends { id: string; searchTier?: number }>(
  results: T[],
  storeDeals: T[],
  max: number = MAX_STORE_DEALS,
): T[] {
  if (storeDeals.length === 0) return results;
  const titleHits = results.filter((r) => (r.searchTier ?? 0) >= 3);
  const titleIds = new Set(titleHits.map((r) => r.id));
  const extra = storeDeals
    .filter((d) => !titleIds.has(d.id))
    .slice(0, max)
    .map((d) => ({ ...d, searchTier: STORE_NAME_TIER }));
  const extraIds = new Set(extra.map((d) => d.id));
  const rest = results.filter((r) => !titleIds.has(r.id) && !extraIds.has(r.id));
  return [...titleHits, ...extra, ...rest];
}
