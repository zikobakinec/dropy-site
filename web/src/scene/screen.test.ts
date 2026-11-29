import { describe, it, expect } from "vitest";
import { fitText, readDeals, wrapLines, screenOffset } from "./screen";

// 10 px per character: easy to reason about widths.
const ctx = { measureText: (t: string) => ({ width: t.length * 10 }) as TextMetrics };

describe("screen text", () => {
  it("fitText cuts with an ellipsis only when needed", () => {
    expect(fitText(ctx, "Bravo", 100)).toBe("Bravo");
    expect(fitText(ctx, "Baku Electronics", 80)).toBe("Baku El…");
  });
  it("wrapLines keeps at most n lines and marks cut text", () => {
    expect(wrapLines(ctx, "Robot yumurta", 200, 2)).toEqual(["Robot yumurta"]);
    const lines = wrapLines(ctx, "Tudors dar kəsim T-Shirt TS240016 qırmızı", 120, 2);
    expect(lines).toHaveLength(2);
    expect(lines[1]!.endsWith("…")).toBe(true);
    lines.forEach((l) => expect(l.length * 10).toBeLessThanOrEqual(120));
  });
});

describe("readDeals", () => {
  it("falls back to the placeholder list without deal cards", () => {
    const root = { querySelectorAll: () => [] } as unknown as ParentNode;
    const deals = readDeals(root);
    expect(deals.length).toBe(8);
    expect(deals.every((d) => !d.image)).toBe(true);
  });
});

describe("screenOffset", () => {
  it("runs from the top of the app to the bottom of the list", () => {
    expect(screenOffset(1)).toBe(0);
    expect(screenOffset(0)).toBeGreaterThan(0);
    expect(screenOffset(-1)).toBe(screenOffset(0));
  });
});

describe("wrapLines keeps every letter", () => {
  it("splits on spaces only (regression: a lost backslash split on the letter s)", () => {
    const lines = wrapLines(ctx, "Tudors kəsim", 1000, 2);
    expect(lines).toEqual(["Tudors kəsim"]);
  });
});
