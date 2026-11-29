import { describe, it, expect } from "vitest";
import { makeSlots, heroOf } from "./layout";
import { cameraZ, flyWindow, objectPose, phoneHome, phonePose, ranks, rowSlot, screenFlash, screenPoint, screenScroll } from "./story";

const slots = makeSlots(16, 7);
const { rank, perKind } = ranks(slots);
const pose = (i: number, s: number, narrow = false) => {
  const sl = slots[i]!;
  return objectPose(heroOf(sl, narrow), sl.kind, rank[i]!, perKind[sl.kind], i, slots.length, s, narrow);
};

describe("phonePose", () => {
  it("is hidden below the fold at the top and at home after the rise", () => {
    const top = phonePose(0, false);
    expect(top.visible).toBe(false);
    expect(top.pos[1]).toBeLessThan(-6);
    const up = phonePose(1, false);
    up.pos.forEach((v, k) => expect(v).toBeCloseTo(phoneHome(false)[k]!, 5));
  });
  it("turns to face the camera and scales up slightly on exit", () => {
    const end = phonePose(5, false);
    expect(end.rotY).toBeCloseTo(0, 5);
    expect(end.rotX).toBeCloseTo(0, 5);
    expect(end.scale).toBeCloseTo(1.08, 5);
  });
  it("is centred behind the text on narrow screens", () => {
    const p = phonePose(2, true);
    expect(p.pos[0]).toBeCloseTo(0, 5);
    expect(p.pos[2]).toBeLessThan(-2);
  });
});

describe("cameraZ", () => {
  it("dollies in only during the exit", () => {
    expect(cameraZ(0, false)).toBe(8);
    expect(cameraZ(4, false)).toBe(8);
    expect(cameraZ(5, false)).toBeCloseTo(6.9, 5);
    expect(cameraZ(5, true)).toBeGreaterThan(cameraZ(5, false));
  });
});

describe("objectPose", () => {
  it("starts in the hero pose, free to float", () => {
    const p = pose(3, 0);
    expect(p.pos).toEqual(heroOf(slots[3]!, false));
    expect(p.free).toBe(1);
    expect(p.scale).toBe(1);
  });
  it("is sorted into its kind's row by the end of step 1", () => {
    for (let i = 0; i < slots.length; i++) {
      const p = pose(i, 2);
      const row = rowSlot(slots[i]!.kind, rank[i]!, perKind[slots[i]!.kind], false);
      p.pos.forEach((v, k) => expect(v).toBeCloseTo(row[k]!, 5));
      expect(p.free).toBe(0);
    }
  });
  it("puts objects of one kind on one row, spread along x", () => {
    const tags = slots.flatMap((s, i) => (s.kind === "tag" ? [pose(i, 2).pos] : []));
    expect(new Set(tags.map((p) => p[1].toFixed(5))).size).toBe(1);
    expect(new Set(tags.map((p) => p[0].toFixed(5))).size).toBe(tags.length);
  });
  it("has every object inside the phone (scale 0) after step 2", () => {
    for (let i = 0; i < slots.length; i++) expect(pose(i, 3.01).scale).toBe(0);
  });
  it("flies in one by one: windows are ordered and inside step 2", () => {
    let prev = -Infinity;
    for (let i = 0; i < 16; i++) {
      const w = flyWindow(i, 16);
      expect(w.start).toBeGreaterThan(prev);
      expect(w.start).toBeGreaterThanOrEqual(2);
      expect(w.end).toBeLessThanOrEqual(3);
      prev = w.start;
    }
  });
  it("lands on the screen point of the phone", () => {
    const w = flyWindow(5, 16);
    const target = screenPoint(5, phonePose(w.end, false));
    const p = pose(5, w.end - 1e-6);
    p.pos.forEach((v, k) => expect(v).toBeCloseTo(target[k]!, 2));
  });
  it("always returns finite numbers", () => {
    for (let s = -1; s <= 6; s += 0.05) for (const narrow of [false, true]) pose(7, s, narrow).pos.forEach((v) => expect(Number.isFinite(v)).toBe(true));
  });
});

describe("screen", () => {
  it("flashes right after a landing and is calm otherwise", () => {
    const end = flyWindow(4, 16).end;
    expect(screenFlash(end + 0.001, 16)).toBeGreaterThan(0.9);
    expect(screenFlash(1.5, 16)).toBe(0);
    expect(screenFlash(4.5, 16)).toBe(0);
  });
  it("scrolls the deal list during steps 2–3 only", () => {
    expect(screenScroll(2)).toBe(0);
    expect(screenScroll(4)).toBe(1);
    expect(screenScroll(3)).toBeGreaterThan(0);
  });
});
