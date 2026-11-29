export type Kind = "tag" | "percent" | "bag";
export type Vec3 = [number, number, number];
export interface Slot { kind: Kind; label: string; home: Vec3; spin: Vec3; scale: number; phase: number }

const KINDS: Kind[] = ["tag", "percent", "bag"];
const LABELS = ["-30%", "-50%", "-20%", "-40%", "-70%"];

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Hero arrangement: a loose ellipse around the headline, deterministic per seed. */
export function makeSlots(count: number, seed = 7): Slot[] {
  const r = rng(seed);
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 + r() * 0.4;
    const radius = 2.2 + r() * 1.6;
    return {
      kind: KINDS[i % KINDS.length]!,
      label: LABELS[i % LABELS.length]!,
      home: [Math.cos(angle) * radius * 1.4, Math.sin(angle) * radius * 0.8, -r() * 2.5],
      spin: [r() * Math.PI, r() * Math.PI, r() * Math.PI],
      scale: 0.7 + r() * 0.5,
      phase: r() * Math.PI * 2,
    };
  });
}

/** Hero text column in world units at z=0 (camera z=8, fov 40, wide screens). */
export const TEXT_ZONE = { minX: -2.8, maxX: 2.0, minY: -2.2, maxY: 2.2 } as const;

/** Moves a hero position out of the text column, to the nearer side. */
export function clearOfText([x, y, z]: Vec3): Vec3 {
  const inside = x > TEXT_ZONE.minX && x < TEXT_ZONE.maxX && y > TEXT_ZONE.minY && y < TEXT_ZONE.maxY;
  if (!inside) return [x, y, z];
  return [x < (TEXT_ZONE.minX + TEXT_ZONE.maxX) / 2 ? TEXT_ZONE.minX - 0.8 : TEXT_ZONE.maxX + 1.0, y, z];
}

/** Hero pose: clear of the text on wide screens; pushed back and narrowed on phones, where text spans the width. */
export function heroOf(slot: Slot, narrow: boolean): Vec3 {
  if (narrow) return [slot.home[0] * 0.6, slot.home[1], slot.home[2] - 3];
  return clearOfText(slot.home);
}

/**
 * Where a point at depth z appears on the backdrop plane, seen from a camera on
 * the z axis: x/y grow with distance (perspective), and so does apparent size.
 */
export function blobOnBackdrop(x: number, y: number, z: number, cameraZ: number, backdropZ: number): [number, number, number] {
  const k = (cameraZ - backdropZ) / Math.max(0.1, cameraZ - z);
  return [x * k, y * k, k];
}
