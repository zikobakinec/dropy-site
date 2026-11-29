import * as THREE from "three";
import { COLORS } from "../ui/tokens";

// All objects are built in code (no model files) to keep the 3D chunk small.

export function tagGeometry(): THREE.ExtrudeGeometry {
  const w = 1.1, h = 0.62, r = 0.12, tip = 0.32;
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - tip, -h / 2);
  s.lineTo(w / 2, 0);
  s.lineTo(w / 2 - tip, h / 2);
  s.lineTo(-w / 2 + r, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r);
  s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const hole = new THREE.Path();
  hole.absarc(w / 2 - tip, 0, 0.07, 0, Math.PI * 2, true);
  s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 3, curveSegments: 12 });
  g.center();
  return g;
}

/** Paper bag: slightly tapered box with a folded rim, so it reads as a bag rather than a crate. */
export function bagGeometry(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(0.8, 0.9, 0.38, 4, 4, 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const k = 1 - (y + 0.45) * 0.08; // narrower towards the top
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}

/** Soft round shadow for the low tier (no shadow pass): a radial gradient drawn once. */
export function blobTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d")!;
  const grd = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(20,33,61,0.55)");
  grd.addColorStop(1, "rgba(20,33,61,0)");
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export const geo = {
  tag: tagGeometry(),
  bag: bagGeometry(),
  handle: new THREE.TorusGeometry(0.2, 0.03, 10, 28, Math.PI),
  blob: new THREE.PlaneGeometry(1, 1),
};

// Clearcoat gives the tags a lacquered, studio-lit highlight from the environment.
export const mat = {
  coral: new THREE.MeshPhysicalMaterial({ color: COLORS.primary, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.12 }),
  coralGloss: new THREE.MeshPhysicalMaterial({ color: COLORS.primary, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06 }),
  teal: new THREE.MeshPhysicalMaterial({ color: COLORS.accent, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.12 }),
  // Paper: fully rough with a faint sheen at grazing angles, like kraft paper.
  paper: new THREE.MeshPhysicalMaterial({ color: COLORS.paper, roughness: 0.95, sheen: 0.6, sheenRoughness: 0.8, sheenColor: new THREE.Color("#fff6e8") }),
  handle: new THREE.MeshPhysicalMaterial({ color: COLORS.accent, roughness: 0.5 }),
  // Labels glow just past the bloom threshold, so only they get a soft halo.
  label: new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#ffffff", emissiveIntensity: 0.85, roughness: 0.4 }),
};
