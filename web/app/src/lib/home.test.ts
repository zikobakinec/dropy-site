import { describe, expect, it } from "vitest";
import type { Campaign } from "./campaign";
import { biggestDiscounts, busiestStores, countByCategory, endingSoonRow, featuredRow, newestRow } from "./home";

const NOW = Date.parse("2026-12-20T12:00:00Z");
const H = 3_600_000;
let n = 0;
function deal(p: Partial<Campaign>): Campaign {
  n += 1;
  return {
    id: `d${n}`, title: `Deal ${n}`, description: "", discount: 0, storeSlug: "a", store: { slug: p.storeSlug ?? "a", name: p.storeSlug ?? "a", short: "a", partner: false },
    category: "geyim", startsAt: new Date(NOW - 24 * H).toISOString(), endsAt: new Date(NOW + 240 * H).toISOString(), endDateEstimated: false,
    locations: [], source: "", featured: false, affiliate: false, imageUrl: "https://x/y.jpg", ...p,
  };
}

describe("home rows", () => {
  it("biggest: highest percent first, stores take turns, label-only percents count", () => {
    const rows = biggestDiscounts([
      deal({ storeSlug: "a", discount: 70 }),
      deal({ storeSlug: "a", discount: 60 }),
      deal({ storeSlug: "b", discount: 50 }),
      deal({ storeSlug: "c", discount: 0, discountLabel: "100 ₼ → 20 ₼" }),
      deal({ storeSlug: "d", discount: 0 }),
    ]);
    expect(rows.map((r) => r.storeSlug)).toEqual(["c", "a", "b", "a"]);
  });

  it("ending: only real end dates within 7 days, soonest first", () => {
    const rows = endingSoonRow(
      [
        deal({ storeSlug: "a", endsAt: new Date(NOW + 100 * H).toISOString() }),
        deal({ storeSlug: "b", endsAt: new Date(NOW + 5 * H).toISOString() }),
        deal({ storeSlug: "c", endsAt: new Date(NOW + 5 * H).toISOString(), endDateEstimated: true }),
        deal({ storeSlug: "d", endsAt: new Date(NOW + 200 * H).toISOString() }),
      ],
      NOW,
    );
    expect(rows.map((r) => r.storeSlug)).toEqual(["b", "a"]);
  });

  it("newest: by created_at", () => {
    const rows = newestRow([deal({ storeSlug: "a", createdAt: "2026-12-01T00:00:00Z" }), deal({ storeSlug: "b", createdAt: "2026-12-19T00:00:00Z" })]);
    expect(rows[0]!.storeSlug).toBe("b");
  });

  it("featured: flagged first, topped up with photo deals", () => {
    const rows = featuredRow([deal({ storeSlug: "a", featured: true }), deal({ storeSlug: "b", discount: 40 }), deal({ storeSlug: "c", discount: 10, imageUrl: undefined })], NOW, 3);
    expect(rows.map((r) => r.storeSlug)).toEqual(["a", "b"]);
  });

  it("counts and busiest stores", () => {
    const list = [deal({ storeSlug: "a", category: "geyim" }), deal({ storeSlug: "a", category: "market" }), deal({ storeSlug: "b", category: "geyim" })];
    expect(countByCategory(list).get("geyim")).toBe(2);
    expect(busiestStores(list).map((s) => [s.slug, s.count])).toEqual([["a", 2], ["b", 1]]);
  });
});
