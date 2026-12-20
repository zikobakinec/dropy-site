import { describe, it, test, expect } from "vitest";
import { discountPercentFromLabel, resolveDiscountPercent } from "./discount-percent";

describe("discountPercentFromLabel", () => {
  it("computes a percent from a real amount-off price-pair label", () => {
    expect(discountPercentFromLabel("259 ₼ → 199 ₼")).toBe(23);
    expect(discountPercentFromLabel("49 ₼ → 35 ₼")).toBe(29);
  });

  it("handles comma-decimal prices", () => {
    expect(discountPercentFromLabel("30,60 ₼ → 13,00 ₼")).toBe(58);
  });

  it("handles the real 'AZN' currency spelling, not just the ₼ symbol — real bug, Bake&Roll's own scraped labels use it", () => {
    expect(discountPercentFromLabel("141.00 AZN → 99.00 AZN")).toBe(30);
    expect(discountPercentFromLabel("30.00 azn → 24.00 azn")).toBe(20);
  });

  it("returns undefined for a descriptive (non-price-pair) label", () => {
    expect(discountPercentFromLabel("Yeni endirim")).toBeUndefined();
    expect(discountPercentFromLabel("2-cisi hədiyyə")).toBeUndefined();
  });

  it("returns undefined when the new price isn't actually lower", () => {
    expect(discountPercentFromLabel("100 ₼ → 120 ₼")).toBeUndefined();
  });

  // Real bug (screenshot, 2026-09-20): iSpace's real labels use a
  // thousands-separator space on 4+-digit prices, which this function
  // never recognized before — every iSpace campaign showed no percent
  // badge at all despite having a real, computable discount.
  it("computes a percent from a real thousands-separator-space price pair", () => {
    expect(discountPercentFromLabel("2 199 ₼ → 699 ₼")).toBe(68);
    expect(discountPercentFromLabel("3 289 ₼ → 2 699 ₼")).toBe(18);
  });

  it("computes a percent from a European period-thousands/comma-decimal price pair", () => {
    expect(discountPercentFromLabel("2.549,99 ₼ → 1.799,99 ₼")).toBe(29);
  });
});

describe("resolveDiscountPercent", () => {
  it("computes a percent from a price-pair label regardless of the label's exact wording", () => {
    expect(resolveDiscountPercent("30,60 ₼ → 13,00 ₼")).toBe(58);
    expect(resolveDiscountPercent("259 ₼ → 199 ₼")).toBe(23);
  });

  it("leaves a genuinely descriptive label alone (e.g. a bogo deal) rather than reducing it to a number", () => {
    expect(resolveDiscountPercent("2-ci 1 ₼-ə")).toBeUndefined();
    expect(resolveDiscountPercent("Yeni endirim")).toBeUndefined();
  });

  it("returns undefined when there's no label at all", () => {
    expect(resolveDiscountPercent(undefined)).toBeUndefined();
  });
});
