import { describe, expect, it } from "vitest";
import {
  bareHost,
  buildComparison,
  ramInText,
  cheapestBuyable,
  phoneQuery,
  priceSpread,
  storageInText,
  type PhonePriceRow,
} from "./phone-compare";

const row = (over: Partial<PhonePriceRow>): PhonePriceRow => ({
  brand: "Apple",
  model: "iPhone 18 Pro",
  storage_gb: 256,
  ram_gb: null,
  color: "Black",
  store_name: "Store",
  store_domain: "store.az",
  store_logo_url: null,
  price_azn: 3589.99,
  old_price_azn: null,
  in_stock: true,
  monthly_credit_azn: null,
  url: "https://store.az/p",
  image_url: null,
  checked_at: "2026-12-22T06:00:00Z",
  ...over,
});

describe("phoneQuery", () => {
  it("asks about a phone line plus a model", () => {
    expect(phoneQuery("iphone 18 pro")).toBe("iphone 18 pro");
    expect(phoneQuery("Samsung Galaxy S26 Ultra 12/256GB")).toBe("Samsung Galaxy S26 Ultra 12/256GB");
    expect(phoneQuery("redmi note 17")).toBe("redmi note 17");
  });

  it("asks about every brand, not only Apple / Samsung / Xiaomi", () => {
    for (const q of ["honor 400", "Tecno Spark 30 Pro", "infinix hot 50i", "ZTE Blade A56", "pixel 9 pro", "moto g85", "OPPO Reno 13 F", "nothing phone 3a"]) {
      expect(phoneQuery(q)).toBe(q);
    }
    expect(phoneQuery("honor")).toBeNull();
    expect(phoneQuery("Infinix Hot 60 Pro Plus 8/256GB")).toBe("Infinix Hot 60 Pro+ 8/256GB");
    expect(phoneQuery("redmi note 14 pro +")).toBe("redmi note 14 Pro+");
    expect(phoneQuery("ZTE A76 5G 6/128GB")).toBe("ZTE Blade A76 5G 6/128GB");
    expect(phoneQuery("Honor 400 üçün qab")).toBeNull();
  });

  it("skips a bare brand, other products and accessories", () => {
    expect(phoneQuery("iphone")).toBeNull();
    expect(phoneQuery("qulaqcıq")).toBeNull();
    expect(phoneQuery("iPhone 17 üçün qab")).toBeNull();
    expect(phoneQuery("Galaxy Watch 8")).toBeNull();
    expect(phoneQuery("iPhone 18 Pro ekran qoruyucu şüşə")).toBeNull();
    expect(phoneQuery("Чехол iPhone 17")).toBeNull();
    expect(phoneQuery("")).toBeNull();
  });
});

describe("storageInText", () => {
  it("reads storage, not RAM", () => {
    expect(storageInText("iPhone 18 Pro 256GB Black")).toBe(256);
    expect(storageInText("Galaxy S26 Ultra 12/512 GB")).toBe(512);
    expect(storageInText("Redmi 17 8 GB / 256 GB")).toBe(256);
    expect(storageInText("iPhone 17 Pro Max 1 TB")).toBe(1024);
    expect(storageInText("iphone 18 pro")).toBeNull();
  });
});

describe("buildComparison", () => {
  it("keeps one offer per store: buyable before out of stock, then the cheapest", () => {
    const c = buildComparison([
      row({ store_domain: "irshad.az", store_name: "İrşad", price_azn: 3399.99, in_stock: false, color: "Silver" }),
      row({ store_domain: "irshad.az", store_name: "İrşad", price_azn: 3499.99, in_stock: true, color: "Burgundy" }),
      row({ store_domain: "era.az", store_name: "ERA", price_azn: 3459.99 }),
      row({ store_domain: "be.az", store_name: "BE", price_azn: "3589.99", in_stock: null }),
      row({ store_domain: "barkod.az", store_name: "Barkod", price_azn: 3100, in_stock: false }),
    ])!;
    const v = c.variants[0]!;
    expect(v.label).toBe("256 GB");
    expect(v.offers.map((o) => [o.store, o.price])).toEqual([
      ["ERA", 3459.99],
      ["İrşad", 3499.99],
      ["BE", 3589.99],
      ["Barkod", 3100],
    ]);
    expect(cheapestBuyable(v)!.store).toBe("ERA");
    expect(priceSpread(v)).toBe(130);
  });

  it("splits variants by storage and RAM, never guessing RAM a store doesn't print", () => {
    const c = buildComparison(
      [
        row({ brand: "Xiaomi", model: "Redmi 17", storage_gb: 128, ram_gb: 4, store_domain: "a.az" }),
        row({ brand: "Xiaomi", model: "Redmi 17", storage_gb: 256, ram_gb: 8, store_domain: "a.az" }),
        row({ brand: "Xiaomi", model: "Redmi 17", storage_gb: 256, ram_gb: null, store_domain: "b.az" }),
        row({ brand: "Xiaomi", model: "Redmi 17", storage_gb: 256, ram_gb: 8, store_domain: "c.az" }),
      ],
      null,
    )!;
    expect(c.variants.map((v) => [v.label, v.offers.length])).toEqual([
      ["4/128 GB", 1],
      ["256 GB", 1],
      ["8/256 GB", 2],
    ]);
    expect(c.defaultKey).toBe("256|8");
  });

  it("starts on the storage the text named", () => {
    const c = buildComparison(
      [
        row({ storage_gb: 256, store_domain: "a.az" }),
        row({ storage_gb: 256, store_domain: "b.az" }),
        row({ storage_gb: 512, store_domain: "a.az" }),
      ],
      "iPhone 18 Pro 512GB",
    )!;
    expect(c.defaultKey).toBe("512|");
    expect(buildComparison([], "iPhone 18 Pro 256GB")).toBeNull();
  });

  it("names the text's own variant only when every parameter is the same", () => {
    const rows = [
      row({ brand: "Xiaomi", model: "Redmi 17", storage_gb: 256, ram_gb: 8, store_domain: "a.az" }),
      row({ brand: "Xiaomi", model: "Redmi 17", storage_gb: 256, ram_gb: 8, nfc: true, store_domain: "c.az" }),
      row({ brand: "Xiaomi", model: "Redmi 17", storage_gb: 256, ram_gb: 12, store_domain: "b.az" }),
    ];
    const key = (text: string, r = rows) => buildComparison(r, text)!.exactKey;
    expect(key("Redmi 17 8/256GB Black")).toBe("256|8");
    expect(key("Redmi 17 NFC 8/256GB Black")).toBe("256|8|nfc");
    expect(key("Redmi 17 12/256GB")).toBe("256|12");
    // a RAM, a storage or an NFC version no store sells; no RAM in the text
    expect(key("Redmi 17 16/256GB")).toBeNull();
    expect(key("Redmi 17 8GB/1TB")).toBeNull();
    expect(key("Redmi 17 no NFC 8/256GB")).toBeNull();
    expect(key("Redmi 17 256GB")).toBeNull();
    // the 5G phone is not the one whose title doesn't say 5G
    const g56 = [row({ brand: "Motorola", model: "Moto G56 5G", storage_gb: 256, ram_gb: 8 })];
    expect(key("Moto G56 5G 8/256GB", g56)).toBe("256|8");
    expect(key("Moto G56 8/256GB", g56)).toBeNull();
    // an iPhone's RAM is the same whether a store prints it or not
    expect(key("iPhone 18 Pro 8/256GB", [row({ ram_gb: null })])).toBe("256|");
    expect(key("iPhone 18 Pro 256GB", [row({ ram_gb: 12 })])).toBe("256|");
  });

  it("labels the NFC variants", () => {
    const c = buildComparison([row({ brand: "Xiaomi", ram_gb: 8, nfc: true }), row({ brand: "Xiaomi", ram_gb: 8, nfc: false })], null)!;
    expect(c.variants.map((v) => v.label)).toEqual(["8/256 GB · NFC", "8/256 GB · NFC-siz"]);
  });
});

describe("ramInText", () => {
  it.each([
    ["HONOR 600 Pro 12GB/512GB", 12],
    ["Redmi Note 17 8/256 GB", 8],
    ["Samsung Galaxy A07 4GB RAM 64GB", 4],
    ["Xiaomi 17T 12+256GB", 12],
    ["Samsung Galaxy S24+ 256GB", null],
    ["Apple iPhone 17 Pro 256GB", null],
    ["iPhone 17 1TB", null],
  ])("%s → %s", (text, gb) => expect(ramInText(text)).toBe(gb));
});

describe("bareHost", () => {
  it("drops www and the path", () => {
    expect(bareHost("https://www.bakuelectronics.az/catalog/x")).toBe("bakuelectronics.az");
    expect(bareHost("Minor Store rəsmi səhifəsi")).toBeNull();
  });
});
