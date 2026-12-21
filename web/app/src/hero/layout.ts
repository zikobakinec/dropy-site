// Hero objects: the landing's price tags, "%" and paper bags (web/src/scene),
// arranged as one loose cluster inside the hero's right column. No phone.
export type HeroKind = "tag" | "percent" | "bag";
export type HeroObject = { kind: HeroKind; label?: string; pos: [number, number, number]; rot: [number, number, number]; scale: number; tone?: "coral" | "teal"; glass?: boolean };

export const HERO_OBJECTS: HeroObject[] = [
  { kind: "tag", label: "-50%", pos: [0.1, 0.25, 0.6], rot: [0.15, -0.35, -0.12], scale: 1.9, glass: true },
  { kind: "tag", label: "-30%", pos: [1.55, 1.45, -0.6], rot: [-0.1, 0.4, 0.22], scale: 1.15, tone: "teal" },
  { kind: "tag", label: "-70%", pos: [-1.6, -1.25, 0.1], rot: [0.2, 0.3, 0.18], scale: 1.25 },
  { kind: "percent", pos: [-1.55, 1.3, -0.4], rot: [0.2, 0.5, -0.2], scale: 0.95 },
  { kind: "bag", pos: [1.45, -1.2, -0.3], rot: [0.1, -0.6, 0.05], scale: 1.25 },
  { kind: "bag", pos: [-2.2, 0.05, -1.5], rot: [0.05, 0.8, -0.1], scale: 0.85 },
  { kind: "tag", label: "-20%", pos: [2.2, 0.15, -1.6], rot: [0.3, -0.5, -0.3], scale: 0.85 },
];

/** Low tier keeps the five nearest objects. */
export function objectsFor(tier: "high" | "low"): HeroObject[] {
  return tier === "high" ? HERO_OBJECTS : HERO_OBJECTS.filter((o) => o.pos[2] > -1);
}

/** Entrance: each object grows in after `delay` seconds, eased (0..1). */
export function entrance(t: number, index: number, step = 0.09, duration = 0.9): number {
  const x = Math.min(1, Math.max(0, (t - index * step) / duration));
  // easeOutBack: a small overshoot, like a tag dropped onto a table
  const c1 = 1.4, c3 = c1 + 1;
  return x === 0 ? 0 : 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}
