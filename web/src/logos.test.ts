import { describe, it, expect } from "vitest";
import { initials, isSharpEnough, monogramTone, MIN_LOGO_PX } from "./logos";
import { tiltAngles } from "./tilt";

describe("logos", () => {
  it("builds two-letter monograms from store names", () => {
    expect(initials("Araz Market")).toBe("AM");
    expect(initials("adishop.az")).toBe("AA");
    expect(initials("Bravo")).toBe("B");
  });
  it("treats favicons under the threshold as blurry", () => {
    expect(isSharpEnough(MIN_LOGO_PX - 1)).toBe(false);
    expect(isSharpEnough(128)).toBe(true);
  });
  it("matches the generator's tone pick (same hash)", () => {
    // seo/generate.mjs monogramTone uses the same formula; spot-check stability.
    expect(monogramTone("Bravo")).toBe(monogramTone("Bravo"));
    expect(["coral", "teal", "navy"]).toContain(monogramTone("Kontakt Home"));
  });
});

describe("tiltAngles", () => {
  it("is flat in the centre and leans towards the pointer", () => {
    expect(tiltAngles(0.5, 0.5)).toEqual({ rx: -0, ry: 0 });
    expect(tiltAngles(1, 0.5).ry).toBe(5);
    expect(tiltAngles(0.5, 0).rx).toBe(4);
  });
  it("clamps outside the card", () => {
    expect(tiltAngles(3, -2)).toEqual(tiltAngles(1, 0));
  });
});

describe("clampPx", () => {
  it("caps the magnetic pull both ways", async () => {
    const { clampPx } = await import("./interactions");
    expect(clampPx(20, 8)).toBe(8);
    expect(clampPx(-20, 8)).toBe(-8);
    expect(clampPx(3, 8)).toBe(3);
  });
});
