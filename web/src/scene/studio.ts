import * as THREE from "three";
import { COLORS } from "../ui/tokens";

export interface Panel { color: string; intensity: number; position: [number, number, number]; size: [number, number]; ring?: boolean }

// Warm studio: big soft key from above-front, peach fill left, cool teal rim
// right, a small ring for the round specular highlight, cream bounce from below.
export const STUDIO: Panel[] = [
  { color: "#fff3e4", intensity: 3.2, position: [0, 5, 3], size: [10, 4] },
  { color: "#ffd9c7", intensity: 1.2, position: [-6, 1, 2], size: [6, 4] },
  { color: "#cfe9e6", intensity: 0.8, position: [6, 0, 1], size: [5, 3] },
  { color: "#ffffff", intensity: 1.6, position: [2, 2, 6], size: [2, 2], ring: true },
  { color: COLORS.background, intensity: 0.5, position: [0, -4, 0], size: [12, 12] },
];

/**
 * Lightformer-style environment map: glowing panels in an empty scene,
 * prefiltered once with PMREM. Same idea as drei <Environment><Lightformer/>,
 * without the HDR/EXR/gain-map loaders drei's Environment bundles (~25 KB gzip).
 */
export function buildStudioEnvironment(renderer: THREE.WebGLRenderer, panels: Panel[] = STUDIO): THREE.Texture {
  const scene = new THREE.Scene();
  // Mid-tone warm surround: the "room" every surface reflects between the panels.
  scene.background = new THREE.Color("#8f8178");
  const disposables: { dispose(): void }[] = [];
  for (const p of panels) {
    const geom = p.ring ? new THREE.RingGeometry(0.35, 0.5, 48) : new THREE.PlaneGeometry(1, 1);
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(p.color).multiplyScalar(p.intensity), side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geom, material);
    mesh.position.set(...p.position);
    mesh.scale.set(p.size[0], p.size[1], 1);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
    disposables.push(geom, material);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(scene, 0.03);
  pmrem.dispose();
  disposables.forEach((d) => d.dispose());
  return target.texture;
}
