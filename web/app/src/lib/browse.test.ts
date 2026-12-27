import { describe, expect, it } from "vitest";
import { NO_FILTERS, applied, hintLabel, localPage, localTree, mostlyPhones, offeredKinds, quickFilters, readAnswer, readUrl, removeApplied, shelfOrder, shelfQuery, splitTyped, toRpc, toggleIn, toggleValue, writeUrl, type BrowseRow, type Facets, type Filters } from "./browse";
import type { Campaign } from "./campaign";

const NOW = Date.parse("2026-12-27T10:00:00Z");
const DAY = 86_400_000;
const deal = (id: string, title: string, over: Partial<Campaign> = {}): Campaign => ({
  id, title, description: "", discount: 20, storeSlug: "a", category: "elektronika", subcategorySlug: "telefon",
  startsAt: new Date(NOW - 10 * DAY).toISOString(), createdAt: new Date(NOW - 10 * DAY).toISOString(), endsAt: new Date(NOW + 5 * DAY).toISOString(), endDateEstimated: false,
  locations: [], source: "", featured: false, affiliate: false, ...over,
});
const chosen = (over: Partial<Filters>): Filters => ({ ...NO_FILTERS, ...over });

describe("filters", () => {
  it("another shelf takes off what stood below the old one", () => {
    const f = chosen({ cat: ["elektronika"], sub: ["telefon"], type: ["iphone"], brand: ["Apple"], attrs: { yaddas: ["256"] } });
    expect(toggleValue(f, "sub", "noutbuk")).toMatchObject({ sub: ["telefon", "noutbuk"], type: [], attrs: {}, brand: ["Apple"] });
  });

  it("every choice is a chip that takes itself off", () => {
    const f = chosen({ type: ["iphone"], attrs: { reng: ["qara", "ag"] }, price: { min: 100 }, pct: 30, days: 3, cheapest: true, drop: true });
    expect(applied(f)).toHaveLength(8);
    expect(applied(f).reduce(removeApplied, f)).toEqual(NO_FILTERS);
    expect(toggleIn(NO_FILTERS, "attr:ram", "8").attrs).toEqual({ ram: ["8"] });
  });

  it("the server is asked only what is chosen, equal choices in equal words", () => {
    expect(toRpc(NO_FILTERS)).toEqual({});
    expect(toRpc(chosen({ brand: ["Sony", "Apple"], price: { max: 500 }, pct: 20 }))).toEqual({ brand: ["Apple", "Sony"], price: [null, 500], pct: 20 });
  });
});

describe("the address", () => {
  const full = chosen({ sub: ["telefon"], type: ["iphone"], brand: ["Apple", "Honor"], store: ["a", "b"], attrs: { yaddas: ["128", "256"], reng: ["qara"] }, price: { min: 0, max: 900 }, pct: 30, days: 7, cheapest: true, drop: true });

  it("keeps every choice, and the words", () => {
    const url = writeUrl(new URLSearchParams("q=iphone"), full, "price_asc");
    expect(decodeURIComponent(url.toString())).toBe("q=iphone&alt=telefon&nov=iphone&brend=Apple,Honor&magaza=a,b&x-yaddas=128,256&x-reng=qara&min=0&max=900&endirim=30&gun=7&ucuz=1&dusen=1&sort=priceAsc");
    expect(readUrl(url)).toEqual({ filters: full, sort: "price_asc" });
  });

  it("drops what is not chosen any more", () => {
    const url = writeUrl(writeUrl(new URLSearchParams("q=iphone"), full, "price_asc"), NO_FILTERS, null);
    expect(url.toString()).toBe("q=iphone");
    expect(readUrl(url)).toEqual({ filters: NO_FILTERS, sort: null });
  });

  it("still opens the links shared before", () => {
    expect(readUrl(new URLSearchParams("kat=elektronika&endirim=50&seher=Bakı&sort=relevant"))).toEqual({ filters: chosen({ cat: ["elektronika"], pct: 50 }), sort: "best" });
    expect(readUrl(new URLSearchParams("market=araz&bolme=market-sud&msort=price"))).toEqual({ filters: chosen({ sub: ["market-sud"], store: ["araz"] }), sort: "price_asc" });
    expect(readUrl(new URLSearchParams("bitir=1")).sort).toBe("ending");
  });

  it("takes no nonsense from it", () => {
    expect(readUrl(new URLSearchParams("endirim=abc&gun=-4&min=x&sort=nearest&alt=,,&x-reng="))).toEqual({ filters: NO_FILTERS, sort: null });
    expect(readUrl(new URLSearchParams("endirim=5000&gun=9999")).filters).toMatchObject({ pct: 99, days: 30 });
  });

  it("opens a shelf", () => {
    expect(shelfQuery({ sub: "telefon", type: "iphone" })).toBe("?alt=telefon&nov=iphone");
    expect(shelfQuery({ sub: null })).toBe("");
  });
});

it("the server's answer has deals and market products side by side", () => {
  const row = { id: "m1", title: "Süd 1 l", price: 1.2, old_price: 2, discount_type: "percent", discount_value: 40, end_date: "2027-01-01T00:00:00Z", stores: { name: "Araz", slug: "araz", logo_url: "l.png" }, type: "sud", brand: null, tier: 3, market: { store_id: "s1", subcategory_slug: "market-sud", catalog_page: 3, conditions: null } } as unknown as BrowseRow;
  const page = readAnswer({ total: 1, corrected: "", near: false, items: [row], facets: { store: [{ v: "araz", n: 1 }] } });
  expect(page.items[0]).toMatchObject({ id: "m1", store: { name: "Araz", logoUrl: "l.png" }, market: { storeId: "s1", catalogPage: 3, discountPct: 40 } });
  expect(page.facets).toMatchObject({ store: [{ v: "araz", n: 1 }], brand: [], price: null });
  expect(readAnswer({ total: 0, corrected: null, near: false, items: [] }).facets).toBeNull();
});

describe("without the server", () => {
  const deals = [
    deal("1", "iPhone 16 256 GB", { discount: 10, priceValue: 1500 }),
    deal("2", "Samsung Galaxy S25", { discount: 40, priceValue: 900, storeSlug: "b", createdAt: new Date(NOW - DAY).toISOString() }),
    deal("3", "Noutbuk Acer", { discount: 30, subcategorySlug: "noutbuk", storeSlug: "b" }),
    deal("4", "iPhone 12", { endsAt: new Date(NOW - DAY).toISOString() }),
  ];
  const ids = (filters: Filters, query = "") => localPage(deals, { query, filters, sort: "discount" }, NOW).items.map((i) => i.id);

  it("finds, narrows and orders the feed's deals, never an ended one", () => {
    expect(ids(NO_FILTERS, "iphone")).toEqual(["1"]);
    expect(ids(NO_FILTERS)).toEqual(["2", "3", "1"]);
    expect(ids(chosen({ sub: ["telefon"], pct: 20 }))).toEqual(["2"]);
    expect(ids(chosen({ days: 3 }))).toEqual(["2"]);
    expect(ids(chosen({ price: { max: 1000 } }))).toEqual(["2"]);
  });

  it("the tree has the subcategories, the fullest first", () => {
    expect(localTree(deals, "elektronika", NOW).map((s) => [s.v, s.n])).toEqual([["telefon", 2], ["noutbuk", 1]]);
  });
});

it("catch-all shelves stand last", () => {
  expect(shelfOrder([{ v: "market-diger" }, { v: "a" }, { v: "x-kampaniyalar" }, { v: "b" }]).map((s) => s.v)).toEqual(["a", "b", "market-diger", "x-kampaniyalar"]);
});

it("a suggestion knows which part of it was typed", () => {
  expect(splitTyped("Telefonlar", "telef")).toEqual([{ text: "Telef", typed: true }, { text: "onlar", typed: false }]);
});

it("an offer names its brand once", () => {
  expect(hintLabel({ t: "type", v: "televizor", brand: "Samsung" }, "Televizorlar")).toBe("Samsung Televizorlar");
  expect(hintLabel({ t: "type", v: "apple-watch", brand: "Apple" }, "Apple Watch")).toBe("Apple Watch");
  expect(hintLabel({ t: "brand", v: "Apple", brand: "Apple" }, "Apple")).toBe("Apple");
});

describe("filters one tap away", () => {
  const facets: Facets = { cat: [], sub: [], type: [], brand: [], store: [], attrs: [], price: null, pct: [{ v: 20, n: 9 }, { v: 50, n: 4 }], days: [{ v: 3, n: 10 }], cheapest: 0, drop: 2 };
  const names = (f: Filters, total = 10) => quickFilters(f, facets, total).map((q) => q.group);
  it("offers what leaves some of the cards, not none and not all", () => {
    expect(names(NO_FILTERS)).toEqual(["drop", "pct"]);
    expect(names(NO_FILTERS, 40)).toEqual(["drop", "pct", "days"]);
    expect(quickFilters(NO_FILTERS, null, 10)).toEqual([]);
  });
  it("does not offer what is chosen, or another step of it", () => {
    expect(names({ ...NO_FILTERS, drop: true, pct: 20 }, 40)).toEqual(["days"]);
    const [drop] = quickFilters({ ...NO_FILTERS, brand: ["LG"] }, facets, 10);
    expect(toRpc(drop!.filters)).toEqual({ brand: ["LG"], drop: true });
  });

  it("the kinds of a card or two among hundreds are left to the filters", () => {
    const type = [{ v: "iphone", n: 88, l: "iPhone" }, { v: "qab", n: 3, l: "Qab" }, { v: "domofon", n: 1, l: "Domofon" }];
    expect(offeredKinds(NO_FILTERS, { ...facets, type }).map((x) => x.v)).toEqual(["iphone", "qab"]);
    expect(offeredKinds({ ...NO_FILTERS, type: ["iphone"] }, { ...facets, type }).map((x) => x.v)).toEqual(["qab"]);
    expect(offeredKinds(NO_FILTERS, { ...facets, type: type.slice(2) })).toHaveLength(1);
    expect(offeredKinds(NO_FILTERS, null)).toEqual([]);
  });

  it("knows a search that found mostly mobile phones", () => {
    const sub = [{ v: "elektronika-telefon", n: 30 }, { v: "elektrik-mallari", n: 2 }];
    expect(mostlyPhones({ ...facets, sub }, 32)).toBe(true);
    expect(mostlyPhones({ ...facets, sub }, 90)).toBe(false);
    expect(mostlyPhones(null, 0)).toBe(false);
  });
});
