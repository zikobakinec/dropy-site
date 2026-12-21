import { describe, it, test, expect } from "vitest";
import { groupBySubcategory, matchesQuery, priceRangeLabel } from "./category-browse";

describe("matchesQuery", () => {
  const title = "Smartfon Xiaomi 18 Pro 12GB/256GB White";
  it("matches word starts, every word", () => {
    expect(matchesQuery(title, "xiao")).toBe(true);
    expect(matchesQuery(title, "xiaomi 256")).toBe(true);
    expect(matchesQuery(title, "xiaomi samsung")).toBe(false);
  });
  it("empty query matches", () => {
    expect(matchesQuery(title, "  ")).toBe(true);
  });
  it("uses synonyms and Azerbaijani i", () => {
    expect(matchesQuery(title, "telefon")).toBe(true);
    expect(matchesQuery("SOYUDUCU BEKO", "soyuducu")).toBe(true);
    expect(matchesQuery("Ütü Philips", "ÜTÜ")).toBe(true);
    expect(matchesQuery("Televizor Samsung 55", "tv")).toBe(true);
  });
  it("does not match the middle of short words", () => {
    expect(matchesQuery("Kondisioner Gree", "on")).toBe(false);
  });
});

describe("groupBySubcategory", () => {
  const subs = [
    { slug: "el-telefon", name: "Telefonlar" },
    { slug: "el-noutbuk", name: "Noutbuklar" },
    { slug: "el-diger", name: "Digər" },
  ];
  it("splits busiest first, catch-all last", () => {
    const items = [
      { id: 1, subcategorySlug: "el-noutbuk" },
      { id: 2, subcategorySlug: "el-telefon" },
      { id: 3, subcategorySlug: "el-telefon" },
      { id: 4, subcategorySlug: null },
    ];
    const g = groupBySubcategory(items, subs);
    expect(g.map((s) => [s.slug, s.campaigns.length])).toEqual([
      ["el-telefon", 2],
      ["el-noutbuk", 1],
      ["el-diger", 1],
    ]);
  });
  it("returns nothing when one type only or subs not loaded", () => {
    const items = [{ subcategorySlug: "el-telefon" }];
    expect(groupBySubcategory(items, subs)).toEqual([]);
    expect(groupBySubcategory(items, [])).toEqual([]);
  });
});

it("priceRangeLabel", () => {
  expect(priceRangeLabel({ max: 10 })).toBe("≤ 10 ₼");
  expect(priceRangeLabel({ min: 10, max: 50 })).toBe("10–50 ₼");
  expect(priceRangeLabel({ min: 1000 })).toBe("1000+ ₼");
});
