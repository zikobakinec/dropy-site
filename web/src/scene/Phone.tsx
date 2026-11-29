import { RoundedBox } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { damp, damp3, dampE } from "maath/easing";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { COLORS } from "../ui/tokens";
import { screenTexture, screenOffset } from "./screen";
import { phonePose, screenFlash, screenScroll } from "./story";

const body = new THREE.MeshPhysicalMaterial({ color: COLORS.foreground, roughness: 0.28, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 });
const bezel = new THREE.MeshStandardMaterial({ color: "#0b1222", roughness: 0.4 });
const buttons = new THREE.MeshPhysicalMaterial({ color: "#26324f", roughness: 0.3, metalness: 0.6 });

/** Glossy phone built in code; its emissive screen shows the app and flashes as deals land in it. */
export function Phone({ story, count }: { story: { s: number }; count: number }) {
  const group = useRef<THREE.Group>(null);
  const screenMat = useRef<THREE.MeshBasicMaterial>(null);
  const tex = useMemo(() => screenTexture(), []);
  useEffect(() => () => tex.dispose(), [tex]);
  const narrow = useThree((st) => st.viewport.aspect < 1);

  useFrame((state, dt) => {
    const g = group.current;
    if (!g) return;
    const s = story.s;
    const pose = phonePose(s, narrow);
    g.visible = pose.visible;
    if (!pose.visible) return;
    const t = state.clock.elapsedTime;
    damp3(g.position, [pose.pos[0], pose.pos[1] + Math.sin(t * 0.9) * 0.05, pose.pos[2]], 0.18, dt);
    dampE(g.rotation, [pose.rotX + Math.sin(t * 0.7) * 0.02, pose.rotY + Math.sin(t * 0.5) * 0.04, 0], 0.22, dt);
    const flash = screenFlash(s, count);
    damp(g.scale, "x", pose.scale * (1 + flash * 0.025), 0.08, dt);
    g.scale.y = g.scale.z = g.scale.x;
    const m = screenMat.current;
    if (m) {
      // Unlit screen just under the bloom threshold; each landing pushes it over for a glow.
      m.color.setScalar(0.92 + flash * 0.9);
      tex.offset.y = screenOffset(screenScroll(s));
    }
  });

  return (
    <group ref={group} position={[0, -8, 0]} visible={false}>
      <RoundedBox args={[1.5, 3.08, 0.16]} radius={0.16} smoothness={6} material={body} />
      {/* black glass bezel, then the lit screen on top of it */}
      <RoundedBox args={[1.42, 3.0, 0.02]} radius={0.13} smoothness={4} position={[0, 0, 0.075]} material={bezel} />
      <mesh position={[0, 0, 0.087]}>
        <planeGeometry args={[1.36, 2.92]} />
        <meshBasicMaterial ref={screenMat} map={tex} color={[0.92, 0.92, 0.92]} toneMapped={false} />
      </mesh>
      {/* camera pill */}
      <mesh position={[0, 1.33, 0.09]} rotation={[0, 0, Math.PI / 2]}>
        <capsuleGeometry args={[0.035, 0.2, 4, 12]} />
        <meshBasicMaterial color="#05080f" />
      </mesh>
      {/* side buttons */}
      <mesh position={[0.77, 0.7, 0]} material={buttons}>
        <boxGeometry args={[0.04, 0.42, 0.06]} />
      </mesh>
      <mesh position={[-0.77, 0.85, 0]} material={buttons}>
        <boxGeometry args={[0.04, 0.24, 0.06]} />
      </mesh>
    </group>
  );
}
