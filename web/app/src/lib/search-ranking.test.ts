import { describe, it, test, expect } from "vitest";
import { relevanceScore, rankForBrowse, rankSearchResults, mergeStoreDeals, STORE_NAME_TIER } from "./search-ranking";

const NOW = Date.parse("2026-10-18T12:00:00Z");
const day = (n: number) => new Date(NOW - n * 86_400_000).toISOString();
const c = (storeSlug: string, discount: number, ageDays: number, image = true) => ({
  id: `${storeSlug}-${discount}-${ageDays}`,
  storeSlug,
  discount,
  startsAt: day(ageDays),
  imageUrl: image ? "x.jpg" : undefined,
});

describe("relevanceScore", () => {
  it("adds discount, freshness and a photo bonus", () => {
    expect(relevanceScore(c("a", 30, 0), NOW)).toBe(60);
    expect(relevanceScore(c("a", 30, 14), NOW)).toBe(40);
    expect(relevanceScore(c("a", 30, 0, false), NOW)).toBe(50);
    expect(relevanceScore(c("a", 95, 30), NOW)).toBe(90); // capped discount
  });
  it("puts a real saving above a cheap item with an inflated cut", () => {
    const pouch = { ...c("irshad", 80, 0), priceValue: 1.99 };
    const tv = { ...c("kontakt", 40, 0), priceValue: 900 };
    const headphones = { ...c("ispace", 30, 0), priceValue: 140 };
    expect(relevanceScore(tv, NOW)).toBeGreaterThan(relevanceScore(pouch, NOW));
    expect(relevanceScore(headphones, NOW)).toBeGreaterThan(relevanceScore(pouch, NOW));
  });
});

describe("rankForBrowse", () => {
  it("is not just newest-first and lets every store take turns", () => {
    const items = [
      ...Array.from({ length: 5 }, (_, i) => c("be", 15 + i, 0)), // one fresh batch from one store
      c("femisun", 40, 3),
      c("irshad", 35, 1),
    ];
    const ranked = rankForBrowse(items, NOW).map((x) => x.storeSlug);
    expect(ranked.slice(0, 3).sort()).toEqual(["be", "femisun", "irshad"]);
    expect(ranked[0]).toBe("femisun"); // 40% three days old beats 19% today
  });
});

describe("rankSearchResults", () => {
  it("keeps the server order within a store and rotates stores", () => {
    const items = [{ id: 1, storeSlug: "be" }, { id: 2, storeSlug: "be" }, { id: 3, storeSlug: "irshad" }];
    expect(rankSearchResults(items).map((x) => x.id)).toEqual([1, 3, 2]);
  });

  it("never puts a lower tier before a higher one", () => {
    const items = [
      { id: 1, storeSlug: "be", searchTier: 3 },
      { id: 2, storeSlug: "be", searchTier: 3 },
      { id: 3, storeSlug: "a", searchTier: 1 },
      { id: 4, storeSlug: "b", searchTier: 1 },
      { id: 5, storeSlug: "c", searchTier: 1 },
    ];
    const ids = rankSearchResults(items).map((x) => x.id);
    expect(ids.slice(0, 2)).toEqual([1, 2]);
    expect(ids.slice(2).sort()).toEqual([3, 4, 5]);
  });

  it("rotates stores inside one tier", () => {
    const items = [
      { id: 1, storeSlug: "be", searchTier: 2 },
      { id: 2, storeSlug: "be", searchTier: 2 },
      { id: 3, storeSlug: "irshad", searchTier: 2 },
    ];
    expect(rankSearchResults(items).map((x) => x.id)).toEqual([1, 3, 2]);
  });
});

describe("mergeStoreDeals", () => {
  const d = (id: string, searchTier?: number) => ({ id, searchTier });

  it("puts store deals after title matches and before weaker matches", () => {
    const merged = mergeStoreDeals([d("t1", 3.5), d("k1", 1.2)], [d("s1"), d("s2")]);
    expect(merged.map((x) => x.id)).toEqual(["t1", "s1", "s2", "k1"]);
    expect(merged[1]!.searchTier).toBe(STORE_NAME_TIER);
  });

  it("moves a store deal the server ranked low up, and keeps a title match where it is", () => {
    const merged = mergeStoreDeals([d("t1", 3), d("s1", 1.1)], [d("t1"), d("s1")]);
    expect(merged.map((x) => x.id)).toEqual(["t1", "s1"]);
    expect(merged[0]!.searchTier).toBe(3);
    expect(merged[1]!.searchTier).toBe(STORE_NAME_TIER);
  });

  it("caps the added deals and leaves results alone without store deals", () => {
    const results = [d("a", 3)];
    expect(mergeStoreDeals(results, [])).toBe(results);
    expect(mergeStoreDeals([], [d("x"), d("y"), d("z")], 2).map((x) => x.id)).toEqual(["x", "y"]);
  });
});
