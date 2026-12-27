import { describe, expect, it } from "vitest";
import { matchesQuery, priceRangeLabel } from "./category-browse";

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
  it("finds a product however its name is typed", () => {
    const s25 = "Samsung Galaxy S25 (SM-S931) 12 GB / 128 GB Silver Shadow";
    for (const q of ["S25", "Samsung s25", "samsung s 25", "s25 128gb", "s25 128 gb", "galaxy s25 12/128"]) expect([q, matchesQuery(s25, q)]).toEqual([q, true]);
    for (const q of ["s26", "samsung s24", "iphone s25", "s25 256"]) expect([q, matchesQuery(s25, q)]).toEqual([q, false]);
    expect(matchesQuery("Smartfon Apple iPhone 17 Pro Max 256GB", "iphone17promax")).toBe(true);
    expect(matchesQuery("Planşet HONOR Pad X7b", "planset")).toBe(true);
    expect(matchesQuery("Uşaq ayaqqabısı", "usaq ayaqqabi")).toBe(true);
    // Azerbaijani letters typed on purpose mean exactly them
    expect(matchesQuery("Dəsmal prag can", "çan")).toBe(false);
    expect(matchesQuery("Suda oyun üçün top", "süd")).toBe(false);
    expect(matchesQuery("Çanta TUCANO", "çan")).toBe(true);
    // a size stays findable by its number
    expect(matchesQuery("Köynək S 44", "44")).toBe(true);
  });
  it("does not match the middle of short words", () => {
    expect(matchesQuery("Kondisioner Gree", "on")).toBe(false);
  });
});

it("priceRangeLabel", () => {
  expect(priceRangeLabel({ max: 10 })).toBe("≤ 10 ₼");
  expect(priceRangeLabel({ min: 10, max: 50 })).toBe("10–50 ₼");
  expect(priceRangeLabel({ min: 1000 })).toBe("1000+ ₼");
});
