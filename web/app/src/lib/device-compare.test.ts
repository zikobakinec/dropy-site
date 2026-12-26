import { describe, expect, it } from "vitest";
import { buildDeviceComparison, deviceQuery, isComparedDeal, isDeviceDeal, namesDevice, shortLabels, type DevicePriceRow } from "./device-compare";

describe("deviceQuery", () => {
  it.each([
    "ipad air", "macbook air m4", "Planşet Samsung Galaxy Tab A11 8/128GB", "redmi pad 2", "mi band 10", "apple watch series 11", "Smart saat Honor Watch 5",
    "notbuk lenovo", "HP Victus 15", "asus vivobook 15", "lenovo loq", "15-fd1131ci", "82VG00YQRK", "NX.DT8ER.001", "планшет huawei",
  ])("asks about %s", (t) => expect(deviceQuery(t)).toBe(t));

  it.each([
    "", "iphone 18 pro", "Samsung Galaxy S25 Ultra 12/256GB", "redmi note 17", "asus zenfone 11", "ipad qab", "apple watch kəməri şarj", "macbook adapter",
    "ayaqqabı", "pampers 5", "televizor", "krem 50ml",
  ])("leaves %p alone", (t) => expect(deviceQuery(t)).toBeNull());
});

it("namesDevice: a deal's title may speak of its glass", () => {
  expect(namesDevice("iPad Pro 11 M5, 256 GB, Wi-Fi, standart şüşə, 2025, Qara")).toBe(true);
  expect(namesDevice("Samsung Galaxy S25 128GB")).toBe(false);
});

it("isDeviceDeal: by shelf, or by title when filed elsewhere", () => {
  expect(isDeviceDeal("smart-saat", "Mibro GS Pro 2 Dark Gray")).toBe(true);
  expect(isDeviceDeal("elektronika-diger", "Planşet Honor Pad 10")).toBe(true);
  expect(isDeviceDeal("telefon", "Samsung Galaxy S25 128GB")).toBe(false);
  expect(isDeviceDeal(undefined, "Ayaqqabı")).toBe(false);
});

it("isComparedDeal: every deal of the shelves whose stores we read, and a device filed elsewhere", () => {
  for (const shelf of ["elektronika", "meiset-texnikasi", "market", "gozellik"]) expect(isComparedDeal(shelf, undefined, "Eti Cin 96q")).toBe(true);
  expect(isComparedDeal("usaq", undefined, "Planşet Honor Pad 10")).toBe(true);
  expect(isComparedDeal("geyim", "ayaqqabi", "Ayaqqabı")).toBe(false);
});

const row = (over: Partial<DevicePriceRow>): DevicePriceRow => ({
  product_key: "a", asked: true, category: "tablet", brand: "Apple", model: "iPad Air", variant: "128 GB · Wi-Fi", color: null,
  store_name: "S", store_domain: "s.az", store_logo_url: null, price_azn: 100, old_price_azn: null, in_stock: true, monthly_credit_azn: null,
  url: "https://s.az/1", image_url: null, checked_at: "2026-12-22T06:00:00Z", ...over,
});

describe("buildDeviceComparison", () => {
  it("one offer per store, the asked version chosen even when another is cheaper", () => {
    const c = buildDeviceComparison([
      row({ price_azn: "120.50", url: "https://s.az/dear" }), row({ price_azn: "110" }), row({ store_domain: "t.az", price_azn: 90, in_stock: false }),
      row({ product_key: "b", asked: false, variant: "64 GB · Wi-Fi", price_azn: 50 }), row({ product_key: "c", asked: false, price_azn: 0 }),
    ])!;
    expect(c).toMatchObject({ kind: "device", model: "iPad Air", defaultKey: "a", exactKey: "a" });
    expect(c.variants.map((v) => v.key)).toEqual(["b", "a"]);
    // in stock first, then the sold-out one
    expect(c.variants[1]!.offers.map((o) => [o.domain, o.price])).toEqual([["s.az", 110], ["t.az", 90]]);
  });
  it("knows market goods from devices and keeps the last day of a leaflet's price", () => {
    const c = buildDeviceComparison([row({ category: "market", variant: "", valid_until: "2027-01-02T19:59:59Z" }), row({ category: "market", variant: "", store_domain: "t.az" })])!;
    expect(c.kind).toBe("goods");
    expect(c.variants[0]!.offers.map((o) => o.until)).toEqual(["2027-01-02T19:59:59Z", null]);
  });
  it("nothing for no rows; no exact version when none is the asked one", () => {
    expect(buildDeviceComparison([])).toBeNull();
    expect(buildDeviceComparison(null)).toBeNull();
    expect(buildDeviceComparison([row({ asked: false })])).toMatchObject({ exactKey: null, defaultKey: "a" });
  });
});

it("shortLabels keeps only what tells the versions apart", () => {
  const v = (key: string, label: string) => ({ key, label, offers: [] });
  expect([...shortLabels([v("a", "42 mm · GPS · Sport Band"), v("b", "46 mm · GPS · Sport Band"), v("c", "46 mm · GPS · Milanese Loop")]).values()]).toEqual([
    "42 mm · Sport Band", "46 mm · Sport Band", "46 mm · Milanese Loop",
  ]);
  expect([...shortLabels([v("a", "128 GB"), v("b", "128 GB · 5G")]).values()]).toEqual(["128 GB", "5G"]);
  expect([...shortLabels([v("a", "128 GB · Wi-Fi")]).values()]).toEqual(["128 GB · Wi-Fi"]);
});
