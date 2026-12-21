import { describe, it, test, expect } from "vitest";
import { isDigerSubcategorySlug, namedSubcategorySlugs, isInDigerRemainder, visibleSubcategories } from "./subcategory-remainder";

describe("isDigerSubcategorySlug", () => {
  it("recognizes a category's catch-all subcategory slug", () => {
    expect(isDigerSubcategorySlug("elektronika-diger")).toBe(true);
  });

  it("rejects a real, named subcategory slug", () => {
    expect(isDigerSubcategorySlug("elektronika-telefon")).toBe(false);
  });
});

describe("namedSubcategorySlugs", () => {
  it("excludes the catch-all slug from the named set", () => {
    const named = namedSubcategorySlugs([
      { slug: "elektronika-telefon" },
      { slug: "elektronika-komputer" },
      { slug: "elektronika-diger" },
    ]);
    expect(named.has("elektronika-telefon")).toBe(true);
    expect(named.has("elektronika-komputer")).toBe(true);
    expect(named.has("elektronika-diger")).toBe(false);
  });

  it("returns an empty set for an empty list", () => {
    expect(namedSubcategorySlugs([]).size).toBe(0);
  });
});

describe("isInDigerRemainder", () => {
  const named = new Set(["elektronika-telefon", "elektronika-komputer"]);

  it("counts an unclassified campaign (null subcategory) as part of the remainder", () => {
    expect(isInDigerRemainder(null, named)).toBe(true);
  });

  it("counts an undefined subcategory as part of the remainder", () => {
    expect(isInDigerRemainder(undefined, named)).toBe(true);
  });

  it("excludes a campaign matching one of the named subcategories", () => {
    expect(isInDigerRemainder("elektronika-telefon", named)).toBe(false);
  });

  it("counts a campaign explicitly tagged 'Digər' as part of the remainder (not in the named set)", () => {
    expect(isInDigerRemainder("elektronika-diger", named)).toBe(true);
  });

  // Regression: an empty namedSlugs set means "subcategories not loaded
  // yet" OR "this category genuinely has zero named subcategories" (e.g.
  // the top-level "Digər" category itself) — reading it as "nothing to
  // exclude, so everything matches" was a real bug (confirmed live via
  // /kateqoriya/diger?sub=diger-diger rendering the whole unfiltered
  // category). Must always match nothing, never everything.
  it("matches nothing — not everything — when namedSlugs is empty", () => {
    const empty = new Set<string>();
    expect(isInDigerRemainder(null, empty)).toBe(false);
    expect(isInDigerRemainder(undefined, empty)).toBe(false);
    expect(isInDigerRemainder("elektronika-telefon", empty)).toBe(false);
    expect(isInDigerRemainder("elektronika-diger", empty)).toBe(false);
  });
});

describe("visibleSubcategories", () => {
  const subs = [
    { slug: "ev-ve-bag-diger" },
    { slug: "ev-ve-bag-kampaniyalar" },
    { slug: "mebel" },
    { slug: "xalcalar" },
    { slug: "qab-qacaq" },
  ];

  it("drops empty subcategories and puts the catch-alls after the busiest real ones", () => {
    const campaigns = [
      { subcategorySlug: "mebel" },
      { subcategorySlug: "qab-qacaq" },
      { subcategorySlug: "qab-qacaq" },
      { subcategorySlug: "ev-ve-bag-kampaniyalar" },
      { subcategorySlug: "ev-ve-bag-kampaniyalar" },
      { subcategorySlug: "ev-ve-bag-kampaniyalar" },
      { subcategorySlug: null },
    ];
    expect(visibleSubcategories(subs, campaigns).map((x) => [x.sub.slug, x.count])).toEqual([
      ["qab-qacaq", 2],
      ["mebel", 1],
      ["ev-ve-bag-kampaniyalar", 3],
      ["ev-ve-bag-diger", 1],
    ]);
  });
});
