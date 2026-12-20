import { describe, it, test, expect } from "vitest";
import { formatPrice } from "./format-price";

describe("formatPrice", () => {
  it("adds the manat sign and drops a zero fraction", () => {
    expect(formatPrice("14.99")).toBe("14.99 ₼");
    expect(formatPrice("25.00")).toBe("25 ₼");
    expect(formatPrice("18.5")).toBe("18.50 ₼");
  });

  it("takes the JSON numbers the API really sends", () => {
    expect(formatPrice(14.99)).toBe("14.99 ₼");
    expect(formatPrice(25)).toBe("25 ₼");
    expect(formatPrice(0)).toBeUndefined();
  });

  it("puts a thousands space in 4+ digit prices (2026-10-29)", () => {
    expect(formatPrice(2399.99)).toBe("2 399.99 ₼");
    expect(formatPrice("2399.99")).toBe("2 399.99 ₼");
    expect(formatPrice(1000)).toBe("1 000 ₼");
    expect(formatPrice(1234567.5)).toBe("1 234 567.50 ₼");
    expect(formatPrice(999)).toBe("999 ₼");
    expect(formatPrice(25)).toBe("25 ₼");
    expect(formatPrice("2 399,99")).toBe("2 399.99 ₼");
  });

  it("keeps an already formatted price", () => {
    expect(formatPrice("249 ₼")).toBe("249 ₼");
  });

  it("gives nothing for an empty, zero or broken value", () => {
    expect(formatPrice(null)).toBeUndefined();
    expect(formatPrice("")).toBeUndefined();
    expect(formatPrice("0")).toBeUndefined();
    expect(formatPrice("1.2.3")).toBeUndefined();
  });
});
