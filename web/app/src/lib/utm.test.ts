import { describe, it, test, expect } from "vitest";
import { withUtm } from "./utm";

describe("withUtm", () => {
  it("adds the three tags to an http(s) link", () => {
    expect(withUtm("https://soliton.az/telefon", "soliton")).toBe(
      "https://soliton.az/telefon?utm_source=dropy.az&utm_medium=web&utm_campaign=soliton",
    );
  });

  it("keeps existing query parameters and the hash", () => {
    const out = new URL(withUtm("https://soliton.az/p?id=5#top", "soliton"));
    expect(out.searchParams.get("id")).toBe("5");
    expect(out.searchParams.get("utm_source")).toBe("dropy.az");
    expect(out.hash).toBe("#top");
  });

  it("leaves a link that already has any utm_* alone", () => {
    const url = "https://soliton.az/p?utm_source=newsletter";
    expect(withUtm(url, "soliton")).toBe(url);
    expect(withUtm("https://soliton.az/p?UTM_term=x", "soliton")).toBe("https://soliton.az/p?UTM_term=x");
  });

  it("skips non-http links and wa.me", () => {
    expect(withUtm("tel:+994501234567", "soliton")).toBe("tel:+994501234567");
    expect(withUtm("https://wa.me/994501234567", "soliton")).toBe("https://wa.me/994501234567");
    expect(withUtm("mailto:a@b.az", "soliton")).toBe("mailto:a@b.az");
  });

  it("returns something that is not a URL unchanged", () => {
    expect(withUtm("Reklam", "soliton")).toBe("Reklam");
  });
});
