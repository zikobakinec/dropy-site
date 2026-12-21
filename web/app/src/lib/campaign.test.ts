import { describe, expect, it } from "vitest";
import { discountPercent, discountText, endingSoon, formatDate, mapCampaignRow, timeLeft, type CampaignRow } from "./campaign";

const row: CampaignRow = {
  id: "11111111-1111-4111-8111-111111111111", title: "Palto", description: null, discount_type: "percent", discount_value: "30", discount_label: null,
  price: 70, old_price: "100", start_date: "2026-12-01T00:00:00Z", end_date: "2026-12-31T00:00:00Z", end_date_estimated: false, is_featured: false,
  source_type: "affiliate", source_url: "https://shop.az/p", image_url: "https://shop.az/small.jpg", image_urls: ["https://shop.az/big.jpg"], created_at: null,
  stores: { slug: "shop", name: "Shop", short_name: "S", is_partner: true, logo_url: null }, categories: { slug: "geyim" }, subcategories: null, campaign_locations: [{ label: "Bakı", lat: null, lng: null }],
};

describe("campaign", () => {
  it("maps a row like the app (one-photo gallery = large cover, prices formatted)", () => {
    const c = mapCampaignRow(row);
    expect(c.imageUrl).toBe("https://shop.az/big.jpg");
    expect(c.price).toBe("70 ₼");
    expect(c.oldPrice).toBe("100 ₼");
    expect(c.priceValue).toBe(70);
    expect(c.affiliate).toBe(true);
    expect(c.locations).toEqual(["Bakı"]);
  });

  it("badge text: price-pair label wins, store label kept, plain percent otherwise", () => {
    expect(discountText({ discount: 0, discountLabel: "2 199 ₼ → 699 ₼" })).toBe("-68%");
    expect(discountText({ discount: 45, discountLabel: "2-ci 1 ₼-ə" })).toBe("2-ci 1 ₼-ə");
    expect(discountText({ discount: 20 })).toBe("-20%");
    expect(discountText({ discount: 0 })).toBeNull();
    expect(discountPercent({ discount: 0, discountLabel: "100 AZN → 75 AZN" })).toBe(25);
  });

  it("time left and ending soon", () => {
    const now = Date.parse("2026-12-20T00:00:00Z");
    expect(timeLeft({ endsAt: "2026-12-20T05:00:00Z", endDateEstimated: false }, now)).toBe("5 saat qalıb");
    expect(timeLeft({ endsAt: "2026-12-23T05:00:00Z", endDateEstimated: false }, now)).toBe("3 gün qalıb");
    expect(timeLeft({ endsAt: "2026-12-23T05:00:00Z", endDateEstimated: true }, now)).toBeNull();
    expect(endingSoon({ endsAt: "2026-12-26T00:00:00Z", endDateEstimated: false }, now)).toBe(true);
    expect(endingSoon({ endsAt: "2026-12-28T00:00:00Z", endDateEstimated: false }, now)).toBe(false);
  });

  it("formats dates in Baku time", () => {
    expect(formatDate("2026-12-31T21:00:00Z")).toBe("1 yanvar 2027");
  });
});
