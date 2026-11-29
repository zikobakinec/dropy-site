// High-tier-only scene pieces, split from the main 3D chunk so low-tier phones never download them.
import { ContactShadows, MeshTransmissionMaterial } from "@react-three/drei";
import * as THREE from "three";
import { COLORS } from "../ui/tokens";

const cream = new THREE.Color(COLORS.background);

/** Frosted coral glass for 2 hero tags. `background` keeps the transparent canvas from showing through as black. */
export function GlassMaterial() {
  return (
    <MeshTransmissionMaterial
      background={cream}
      color="#ffe3d8"
      attenuationColor={COLORS.primary}
      attenuationDistance={0.9}
      transmission={1}
      thickness={0.35}
      roughness={0.32}
      ior={1.4}
      chromaticAberration={0.04}
      anisotropicBlur={0.2}
      clearcoat={1}
      samples={6}
      resolution={256}
    />
  );
}

/** Soft contact shadows cast onto the invisible backdrop plane behind the objects (plane faces the camera). */
export function BackdropShadows({ position }: { position: [number, number, number] }) {
  return <ContactShadows position={position} rotation-x={Math.PI / 2} scale={[22, 14]} far={6} blur={2.6} opacity={0.32} resolution={512} color={COLORS.foreground} />;
}
