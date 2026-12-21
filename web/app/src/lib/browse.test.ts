import { describe, expect, it } from "vitest";
import { EMPTY_FILTERS, activeFilterCount, applyFilters, parseFilters, sortItems, writeFilters, type Filters } from "./browse";
import type { Campaign } from "./campaign";

const NOW = Date.parse("2026-12-20T12:00:00Z");
const H = 3_600_000;
let n = 0;
function deal(p: Partial<Campaign>): Campaign {
  n += 1;
  return {
    id: `d${n}`, title: `Deal ${n}`, description: "", discount: 0, storeSlug: "a", category: "geyim",
    startsAt: new Date(NOW - 24 * H).toISOString(), endsAt: new Date(NOW + 240 * H).toISOString(), endDateEstimated: false,
    locations: ["Bakı"], source: "", featured: false, affiliate: false, ...p,
  };
}
const f = (p: Partial<Filters>): Filters => ({ ...EMPTY_FILTERS, ...p });

describe("filters in the URL", () => {
  it("round-trips and drops empty values", () => {
    const params = writeFilters(new URLSearchParams("q=palto&sehife=3"), f({ stores: ["a", "b"], minDiscount: 30, price: { min: 10 }, endingOnly: true, sort: "priceAsc" }));
    expect(params.toString()).toBe("q=palto&magaza=a%2Cb&endirim=30&min=10&bitir=1&sort=priceAsc");
    expect(parseFilters(params)).toEqual(f({ stores: ["a", "b"], minDiscount: 30, price: { min: 10, max: undefined }, endingOnly: true, sort: "priceAsc" }));
  });
  it("ignores an unknown sort and nonsense numbers", () => {
    expect(parseFilters(new URLSearchParams("sort=nearest&endirim=abc&min=x")).sort).toBe("relevant");
    expect(parseFilters(new URLSearchParams("endirim=abc")).minDiscount).toBe(0);
  });
  it("counts active filters, not the page's own fixed one", () => {
    expect(activeFilterCount(f({ categories: ["geyim"], stores: ["a"], city: "Bakı" }), { category: true })).toBe(2);
  });
});

describe("applyFilters", () => {
  const items = [
    deal({ storeSlug: "a", discount: 50, priceValue: 20, subcategorySlug: "geyim-qadin" }),
    deal({ storeSlug: "b", discount: 10, priceValue: 500, locations: ["Gəncə"] }),
    deal({ storeSlug: "c", discount: 0, discountLabel: "100 ₼ → 40 ₼", subcategorySlug: "unknown-sub" }),
    deal({ storeSlug: "d", category: "market", endsAt: new Date(NOW + 5 * H).toISOString() }),
  ];
  const subsOf = (cat: string) => (cat === "geyim" ? [{ slug: "geyim-qadin" }, { slug: "geyim-kisi" }, { slug: "geyim-diger" }] : []);

  it("minimum discount uses the label's percent too", () => {
    expect(applyFilters(items, f({ minDiscount: 50 }), subsOf, NOW).map((c) => c.storeSlug)).toEqual(["a", "c"]);
  });
  it("price range keeps priced items only", () => {
    expect(applyFilters(items, f({ price: { max: 100 } }), subsOf, NOW).map((c) => c.storeSlug)).toEqual(["a"]);
  });
  it("city matches a location label (az case rules)", () => {
    expect(applyFilters(items, f({ city: "gəncə" }), subsOf, NOW).map((c) => c.storeSlug)).toEqual(["b"]);
  });
  it("'Digər' subcategory = the category's deals outside its named subcategories", () => {
    expect(applyFilters(items, f({ subcategories: ["geyim-diger"] }), subsOf, NOW).map((c) => c.storeSlug)).toEqual(["b", "c"]);
  });
  it("ending only and category", () => {
    expect(applyFilters(items, f({ endingOnly: true }), subsOf, NOW).map((c) => c.storeSlug)).toEqual(["d"]);
    expect(applyFilters(items, f({ categories: ["market"] }), subsOf, NOW)).toHaveLength(1);
  });
  it("skip leaves one facet out for its own counts", () => {
    expect(applyFilters(items, f({ stores: ["a"], minDiscount: 50 }), subsOf, NOW, "stores").map((c) => c.storeSlug)).toEqual(["a", "c"]);
  });
});

describe("sortItems", () => {
  const items = [
    deal({ storeSlug: "a", priceValue: 30, discount: 20, createdAt: "2026-12-10T00:00:00Z" }),
    deal({ storeSlug: "a", priceValue: 10, discount: 60, createdAt: "2026-12-19T00:00:00Z" }),
    deal({ storeSlug: "b", discount: 40, createdAt: "2026-12-15T00:00:00Z", endsAt: new Date(NOW + 3 * H).toISOString() }),
  ];
  it("price: priced first in order, unpriced last", () => {
    expect(sortItems(items, "priceAsc", false, NOW).map((c) => c.priceValue ?? null)).toEqual([10, 30, null]);
    expect(sortItems(items, "priceDesc", false, NOW).map((c) => c.priceValue ?? null)).toEqual([30, 10, null]);
  });
  it("newest is strict", () => {
    expect(sortItems(items, "new", false, NOW).map((c) => c.createdAt)).toEqual(["2026-12-19T00:00:00Z", "2026-12-15T00:00:00Z", "2026-12-10T00:00:00Z"]);
  });
  it("discount: biggest first, no two neighbours from one store when avoidable", () => {
    expect(sortItems(items, "discount", false, NOW).map((c) => c.discount)).toEqual([60, 40, 20]);
  });
  it("ending: only the 7-day window", () => {
    expect(sortItems(items, "ending", false, NOW).map((c) => c.storeSlug)).toEqual(["b"]);
  });
  it("search results keep the server's tiers", () => {
    const hits = [{ ...items[0]!, searchTier: 3 }, { ...items[2]!, searchTier: 1 }];
    expect(sortItems(hits, "relevant", true, NOW).map((c) => c.searchTier)).toEqual([3, 1]);
  });
});
