import { describe, it, expect } from "vitest";
import { makeSlots, heroOf, TEXT_ZONE, blobOnBackdrop } from "./layout";

describe("makeSlots", () => {
  it("is deterministic for a seed and mixes all three kinds", () => {
    const a = makeSlots(9, 3);
    expect(a).toEqual(makeSlots(9, 3));
    expect(a).toHaveLength(9);
    expect(new Set(a.map((s) => s.kind))).toEqual(new Set(["tag", "percent", "bag"]));
  });
});

describe("heroOf", () => {
  it("never leaves a wide-screen hero object inside the text column", () => {
    for (const s of makeSlots(16, 7)) {
      const [x, y] = heroOf(s, false);
      const inside = x > TEXT_ZONE.minX && x < TEXT_ZONE.maxX && y > TEXT_ZONE.minY && y < TEXT_ZONE.maxY;
      expect(inside).toBe(false);
    }
  });
  it("pushes hero objects back on narrow screens", () => {
    const s = makeSlots(9, 7)[0]!;
    expect(heroOf(s, true)[2]).toBe(s.home[2] - 3);
  });
});

describe("blobOnBackdrop", () => {
  it("projects a point onto the backdrop along the camera ray", () => {
    // camera z=8, object at z=0, backdrop z=-5: 13/8 times further out.
    const [x, y, k] = blobOnBackdrop(2, -1, 0, 8, -5);
    expect(k).toBeCloseTo(13 / 8);
    expect(x).toBeCloseTo(2 * 13 / 8);
    expect(y).toBeCloseTo(-13 / 8);
  });
  it("leaves a point already on the backdrop where it is", () => {
    expect(blobOnBackdrop(1, 1, -5, 8, -5)).toEqual([1, 1, 1]);
  });
});
