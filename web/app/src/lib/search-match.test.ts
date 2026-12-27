import { describe, it, expect } from "vitest";
import { synonymsFor, normalizeAzText, matchStoresByName } from "./search-match";

describe("synonymsFor", () => {
  it("returns every term in the matched synonym group, including the query itself", () => {
    expect(synonymsFor("tv")).toEqual(["tv", "televizor"]);
    // One-way: "televizor" must not widen to "tv" — TV wall sockets matched it.
    expect(synonymsFor("televizor")).toEqual(["televizor"]);
  });

  it("returns the term unchanged, as a single-element array, when it has no known synonym", () => {
    expect(synonymsFor("qazan")).toEqual(["qazan"]);
  });
});

describe("normalizeAzText", () => {
  // Real bug report (2026-09-11): a plain toLowerCase() turns İ into "i̇"
  // (dotted + combining mark) and ASCII I into "i" instead of "ı", so
  // "ÇİLÇIRAQ" never matched a search for "çılçıraq" before this fix.
  // Both real scraped conventions must collapse to the same normalized
  // text.
  it("collapses dotted İ, ASCII I, and dotless ı to the same canonical form", () => {
    expect(normalizeAzText("ÇİLÇIRAQ 88136-6 QARA")).toBe("çilçiraq 88136-6 qara");
    expect(normalizeAzText("çılçıraq")).toBe("çilçiraq");
  });

  it("still lowercases every other Azerbaijani letter normally", () => {
    expect(normalizeAzText("ƏTİR VƏ PARFÜMERİYA")).toBe("ətir və parfümeriya");
  });
});

describe("matchStoresByName", () => {
  const stores = [
    { name: "A’Fandy Jewelry" },
    { name: "Bravo Market" },
    { name: "Decathlon" },
    { name: "Mart Store" },
    { name: "İrşad Electronics" },
  ];
  const names = (q: string) => matchStoresByName(stores, q).map((s) => s.name);

  it("matches a store from 3 typed letters", () => {
    expect(names("brav")).toEqual(["Bravo Market"]);
    expect(names("dec")).toEqual(["Decathlon"]);
  });

  it("needs at least 3 letters", () => {
    expect(names("br")).toEqual([]);
    expect(names("  ")).toEqual([]);
  });

  it("matches a later word of the name, after names that start with the query", () => {
    expect(names("mar")).toEqual(["Mart Store", "Bravo Market"]);
  });

  it("ignores case, dotted İ and marks inside the name", () => {
    expect(names("IRŞ")).toEqual(["İrşad Electronics"]);
    expect(names("afan")).toEqual(["A’Fandy Jewelry"]);
  });

  it("does not match letters in the middle of a word", () => {
    expect(names("cath")).toEqual([]);
  });
});
