import { describe, it, test, expect } from "vitest";
import { filterByPrice, parsePriceInput, sortByNearest, sortByNewest, sortByPrice } from "./search-sort";

const item = (id: string, priceValue?: number, createdAt?: string, startsAt = "2026-01-01T00:00:00Z") => ({
  id,
  priceValue,
  createdAt,
  startsAt,
});

describe("sortByNewest", () => {
  it("orders by when the card was added to Dropy, not the sale start date", () => {
    const old = item("old", undefined, "2026-11-01T00:00:00Z", "2026-11-15T00:00:00Z");
    const fresh = item("fresh", undefined, "2026-11-20T00:00:00Z", "2026-10-01T00:00:00Z");
    expect(sortByNewest([old, fresh]).map((c) => c.id)).toEqual(["fresh", "old"]);
  });

  it("falls back to startsAt for a cached feed without createdAt", () => {
    const a = item("a", undefined, undefined, "2026-11-01T00:00:00Z");
    const b = item("b", undefined, undefined, "2026-11-10T00:00:00Z");
    expect(sortByNewest([a, b]).map((c) => c.id)).toEqual(["b", "a"]);
  });
});

describe("sortByPrice", () => {
  const list = [item("none"), item("mid", 50), item("cheap", 5), item("dear", 900)];

  it("sorts cheapest first and puts unpriced items last", () => {
    expect(sortByPrice(list, "asc").map((c) => c.id)).toEqual(["cheap", "mid", "dear", "none"]);
  });

  it("sorts dearest first and still puts unpriced items last", () => {
    expect(sortByPrice(list, "desc").map((c) => c.id)).toEqual(["dear", "mid", "cheap", "none"]);
  });
});

describe("filterByPrice", () => {
  const list = [item("none"), item("a", 9.99), item("b", 10), item("c", 60)];

  it("keeps everything without a range", () => {
    expect(filterByPrice(list, {})).toHaveLength(4);
  });

  it("keeps only priced items inside the range, bounds included", () => {
    expect(filterByPrice(list, { min: 10, max: 60 }).map((c) => c.id)).toEqual(["b", "c"]);
    expect(filterByPrice(list, { max: 10 }).map((c) => c.id)).toEqual(["a", "b"]);
  });
});

describe("parsePriceInput", () => {
  it("reads comma decimals and ignores blanks or junk", () => {
    expect(parsePriceInput("12,5")).toBe(12.5);
    expect(parsePriceInput(" 40 ")).toBe(40);
    expect(parsePriceInput("")).toBeUndefined();
    expect(parsePriceInput("abc")).toBeUndefined();
  });
});

describe("sortByNearest (map #9)", () => {
  it("puts deals of the nearest store first and stores without branches last, in order", () => {
    const km: Record<string, number> = { bravo: 0.9, oba: 0.3 };
    const items = [
      { id: 1, storeSlug: "online" },
      { id: 2, storeSlug: "bravo" },
      { id: 3, storeSlug: "oba" },
      { id: 4, storeSlug: "shop" },
    ];
    expect(sortByNearest(items, (s) => km[s] ?? null).map((c) => c.id)).toEqual([3, 2, 1, 4]);
  });
});
