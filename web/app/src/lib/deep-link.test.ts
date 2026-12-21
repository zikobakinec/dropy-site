import { describe, expect, it } from "vitest";
import { restoredPath } from "./deep-link";

describe("restoredPath", () => {
  it("returns the path 404.html carried", () => {
    expect(restoredPath("?p=%2Fkampaniya%2Fabc")).toBe("/kampaniya/abc");
    expect(restoredPath("?p=%2Faxtaris%3Fq%3Dpalto%26sort%3Dnew")).toBe("/axtaris?q=palto&sort=new");
  });
  it("ignores anything that is not a same-site path", () => {
    expect(restoredPath("")).toBeNull();
    expect(restoredPath("?p=https%3A%2F%2Fevil.example")).toBeNull();
    expect(restoredPath("?p=%2F%2Fevil.example")).toBeNull();
    expect(restoredPath("?p=%2F%5Cevil.example")).toBeNull();
  });
});
