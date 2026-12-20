import { describe, expect, it } from "vitest";
import { HERO_OBJECTS, entrance, objectsFor } from "./layout";

describe("hero layout", () => {
  it("has no phone, only the landing's objects", () => {
    expect(new Set(HERO_OBJECTS.map((o) => o.kind))).toEqual(new Set(["tag", "percent", "bag"]));
  });
  it("low tier keeps fewer, nearer objects", () => {
    expect(objectsFor("low").length).toBeLessThan(objectsFor("high").length);
    expect(objectsFor("low").every((o) => o.pos[2] > -1)).toBe(true);
  });
  it("entrance starts at 0, overshoots a little and settles at 1", () => {
    expect(entrance(0, 0)).toBe(0);
    expect(entrance(10, 3)).toBe(1);
    const peak = Math.max(...Array.from({ length: 50 }, (_, i) => entrance(i / 50, 0)));
    expect(peak).toBeGreaterThan(1);
    expect(peak).toBeLessThan(1.15);
    expect(entrance(0.05, 2)).toBe(0); // later objects wait their turn
  });
});
