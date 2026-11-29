// Scroll story math, pure and unit-tested. `s` runs 0..5 across the page:
//   0–1 rise   hero → "Necə işləyir?": the phone rises into view
//   1–2 sort   step 1: chaos settles into rows, one row per kind
//   2–3 fly    step 2: objects fly into the phone screen one by one
//   3–4 show   step 3: the screen scrolls through deals
//   4–5 exit   leaving #how: phone turns to the camera, camera dollies in
import type { Kind, Slot, Vec3 } from "./layout";

export const SEGMENTS = 5;

export const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
export const smooth = (t: number) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};
const easeOutBack = (t: number) => {
  const x = clamp01(t), c = 1.4;
  return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2;
};
const easeInOut = (t: number) => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// ---------- phone ----------

export interface PhonePose { pos: Vec3; rotX: number; rotY: number; scale: number; visible: boolean }

/** Wide screens: right of the text column. Phones: centred, pushed back behind the text. */
export function phoneHome(narrow: boolean): Vec3 {
  return narrow ? [0, 0.2, -2.5] : [3.2, -0.15, 0];
}

export function phonePose(s: number, narrow: boolean): PhonePose {
  const home = phoneHome(narrow);
  const rise = easeOutBack(s / 1);
  const exit = smooth(s - 4);
  const y = lerp(-7.5, home[1], rise);
  const x = lerp(home[0], narrow ? 0 : 2.4, exit);
  return {
    pos: [x, y, home[2]],
    rotX: lerp(lerp(0.35, 0.08, rise), 0, exit),
    rotY: lerp(lerp(-1.1, -0.42, rise) + 0.1 * smooth((s - 1) / 3), 0, exit),
    scale: lerp(1, 1.08, exit),
    visible: s > 0.01,
  };
}

/** Camera distance: a slight dolly-in while the phone turns to face it. */
export function cameraZ(s: number, narrow: boolean): number {
  return 8 - (narrow ? 0.6 : 1.1) * smooth(s - 4);
}

// ---------- objects ----------

const KIND_ROW: Record<Kind, number> = { tag: 0, percent: 1, bag: 2 };

/** Rank of each slot within its kind (0, 1, 2… per kind) and the size of each kind. */
export function ranks(slots: Slot[]): { rank: number[]; perKind: Record<Kind, number> } {
  const perKind: Record<Kind, number> = { tag: 0, percent: 0, bag: 0 };
  const rank = slots.map((s) => perKind[s.kind]++);
  return { rank, perKind };
}

/** Step 1 "Kateqoriyanı seç": one tidy row per kind, beside the phone. */
export function rowSlot(kind: Kind, rank: number, ofKind: number, narrow: boolean): Vec3 {
  const row = KIND_ROW[kind];
  if (narrow) return [(rank - (ofKind - 1) / 2) * 0.55, 2.3 - row * 0.8, -3.5];
  return [0.85 + (rank - (ofKind - 1) / 2) * 0.48, 0.95 - row * 0.95, -0.4];
}

/** Step 2: the s-window in which object `order` (0..count-1) flies into the phone. */
export function flyWindow(order: number, count: number): { start: number; end: number } {
  const start = 2 + (order / Math.max(1, count)) * 0.72;
  return { start, end: start + 0.24 };
}

/** A point on the phone screen for object `order`, in world space (follows the phone's turn). */
export function screenPoint(order: number, phone: PhonePose): Vec3 {
  const col = order % 3, row = Math.floor(order / 3) % 6;
  const lx = (col - 1) * 0.38, ly = 1.0 - row * 0.4, lz = 0.12;
  const c = Math.cos(phone.rotY), sn = Math.sin(phone.rotY);
  return [phone.pos[0] + lx * c + lz * sn, phone.pos[1] + ly, phone.pos[2] - lx * sn + lz * c];
}

export interface ObjectPose {
  pos: Vec3;
  /** Multiplier on the slot's own scale (0 = inside the phone). */
  scale: number;
  /** 1 = free hero float + pointer, 0 = calm and controlled. */
  free: number;
}

export function objectPose(hero: Vec3, kind: Kind, rank: number, ofKind: number, order: number, count: number, s: number, narrow: boolean): ObjectPose {
  const row = rowSlot(kind, rank, ofKind, narrow);
  // Sorting starts late in the rise and finishes by the end of step 1, staggered per object.
  const sortT = smooth((s - 0.75 - (order / Math.max(1, count)) * 0.45) / 0.75);
  const { start, end } = flyWindow(order, count);
  const flyT = clamp01((s - start) / (end - start));
  if (flyT <= 0) return { pos: lerp3(hero, row, sortT), scale: lerp(1, 0.55, sortT), free: 1 - sortT };
  if (flyT >= 1) return { pos: screenPoint(order, phonePose(s, narrow)), scale: 0, free: 0 };
  const target = screenPoint(order, phonePose(s, narrow));
  const e = easeInOut(flyT);
  const p = lerp3(row, target, e);
  p[1] += Math.sin(Math.PI * flyT) * 0.55; // small hop on the way in
  return { pos: p, scale: lerp(0.55, 0.08, e * e), free: 0 };
}

/** 0..1 screen flash: a short pulse each time an object lands in the phone. */
export function screenFlash(s: number, count: number): number {
  let f = 0;
  for (let i = 0; i < count; i++) {
    const u = (s - flyWindow(i, count).end) / 0.07;
    if (u >= 0 && u < 1) f = Math.max(f, 1 - u);
  }
  return f;
}

/** 0..1 how far the screen's deal list has scrolled (steps 2–3). */
export function screenScroll(s: number): number {
  return smooth((s - 2.2) / 1.8);
}
