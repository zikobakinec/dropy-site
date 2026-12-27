import { describe, it, expect } from "vitest";
import { relevanceScore, rankForBrowse } from "./search-ranking";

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
