import { describe, expect, it } from "vitest";
import { mapComparedRow, shortDealId } from "./compare-list";
import { checkedText, dealIdOf, offerTarget, untilDate } from "./compare-view";
import type { PhoneOffer } from "./phone-compare";
import { paths } from "./links";

const ID = "95f9b682-4d02-4e51-a8d0-90fbb5551b13";

describe("where a store's price opens", () => {
  it("a Dropy deal opens its own page", () => {
    expect(offerTarget({ url: `deal:${ID}`, category: "electronics" })).toEqual({ deal: ID });
    // A phone's row does not say what it is.
    expect(offerTarget({ url: `deal:${ID}` })).toEqual({ deal: ID });
  });
  it("a market's or a perfumery's deal may be a catalog product: the product page tells", () => {
    expect(offerTarget({ url: `deal:${ID}`, category: "market" })).toEqual({ product: `deal:${ID}` });
    expect(offerTarget({ url: `deal:${ID}`, category: "beauty" })).toEqual({ product: `deal:${ID}` });
  });
  it("any other address is the store's own, with our tags", () => {
    const t = offerTarget({ url: "https://www.example.com/p/1?x=2", category: "electronics" });
    expect(t).toEqual({ href: "https://www.example.com/p/1?x=2&utm_source=dropy.az&utm_medium=web&utm_campaign=qiymet-muqayisesi" });
  });
});

it("reads a deal's id from its address", () => {
  expect(dealIdOf(`deal:${ID}`)).toBe(ID);
  expect(dealIdOf("https://example.com")).toBeNull();
  expect(dealIdOf(null)).toBeNull();
  expect(shortDealId(ID)).toBe("95f9b6824d");
});

it("writes the addresses of the comparison pages, a key with | and spaces too", () => {
  expect(paths.compareList()).toBe("/muqayise");
  expect(paths.compareList({ shelf: "market", sub: null })).toBe("/muqayise?shelf=market");
  const url = new URL(paths.compare({ k: "g|milla xama|g:300|percent=25" }), "https://dropy.az");
  expect(url.searchParams.get("k")).toBe("g|milla xama|g:300|percent=25");
  expect(new URL(paths.product(`deal:${ID}`), "https://dropy.az").searchParams.get("u")).toBe(`deal:${ID}`);
});

describe("how old a price is", () => {
  const now = Date.parse("2026-12-27T08:00:00Z"); // 12:00 in Baku
  const offer = (over: Partial<PhoneOffer>): PhoneOffer => ({
    store: "A", domain: "a.az", logoUrl: null, price: 1, oldPrice: null, inStock: true, url: "https://a.az", color: null, imageUrl: null, checkedAt: "2026-12-27T05:00:00Z", ...over,
  });
  it("counts the days in Baku time", () => {
    expect(checkedText(offer({}), "az", now)).toBe("Bu gün yoxlanılıb");
    // 23:00 UTC is already the next day in Baku.
    expect(checkedText(offer({ checkedAt: "2026-12-26T21:00:00Z" }), "az", now)).toBe("Bu gün yoxlanılıb");
    expect(checkedText(offer({ checkedAt: "2026-12-26T18:00:00Z" }), "az", now)).toBe("Dünən yoxlanılıb");
  });
  it("says when a price may have changed", () => {
    expect(checkedText(offer({ checkedAt: "2026-12-24T10:00:00Z" }), "az", now)).toBe("24 dekabr 2026 tarixində yoxlanılıb, dəyişmiş ola bilər");
  });
  it("a leaflet's price has a last day", () => {
    const o = offer({ until: "2027-01-06T19:59:59.999Z" });
    expect(checkedText(o, "az", now)).toBe("Kataloq qiyməti · 6 yanvaradək");
    expect(untilDate(o.until!, "ru")).toBe("до 6 января");
    expect(untilDate(o.until!, "en")).toBe("until 6 January");
  });
});

it("reads one row of the list: numbers may come as text", () => {
  const row = { key: "k", shelf: "market", name: "Süd 1 l", label: "", stores: 3, low: "2.79", high: "2.99", store_name: "A", store_logo_url: null, image_url: null, total: 9 };
  expect(mapComparedRow(row)).toMatchObject({ low: 2.79, difference: 0.2, stores: 3, total: 9 });
});
