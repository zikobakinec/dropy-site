// The hero's live 3D: the landing's code (web/src/scene: geometry, clearcoat
// materials, studio environment, frosted glass, the bundled digits typeface)
// in a smaller canvas. Loaded only after the first interaction, like the landing.
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { AdaptiveDpr, Center, PerformanceMonitor, Text3D } from "@react-three/drei";
import { damp3, dampE } from "maath/easing";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { geo, mat } from "../../../src/scene/geometry";
import { buildStudioEnvironment } from "../../../src/scene/studio";
import digits from "../../../src/scene/fonts/manrope-800-digits.typeface.json";
import { entrance, objectsFor, type HeroObject } from "./layout";

const GlassMaterial = lazy(() => import("../../../src/scene/high").then((m) => ({ default: m.GlassMaterial })));
const font = digits as unknown as Parameters<typeof Text3D>[0]["font"];

function Label({ text, flip = false, size = 0.21 }: { text: string; flip?: boolean; size?: number }) {
  return (
    <group position={[-0.15, 0, flip ? -0.07 : 0.07]} rotation={[0, flip ? Math.PI : 0, 0]}>
      <Center>
        <Text3D font={font} size={size} height={0.03} curveSegments={5} bevelEnabled bevelSize={0.006} bevelThickness={0.008} bevelSegments={2} letterSpacing={-0.01} material={mat.label}>
          {text}
        </Text3D>
      </Center>
    </group>
  );
}

function Shape({ o, glass }: { o: HeroObject; glass: boolean }) {
  if (o.kind === "tag")
    return (
      <group>
        {glass ? (
          <mesh geometry={geo.tag}>
            <Suspense fallback={<primitive object={mat.coral} attach="material" />}>
              <GlassMaterial />
            </Suspense>
          </mesh>
        ) : (
          <mesh geometry={geo.tag} material={o.tone === "teal" ? mat.teal : mat.coral} />
        )}
        <Label text={o.label ?? ""} />
        <Label text={o.label ?? ""} flip />
      </group>
    );
  if (o.kind === "percent")
    return (
      <Center>
        <Text3D font={font} size={1} height={0.14} curveSegments={10} bevelEnabled bevelSize={0.035} bevelThickness={0.04} bevelSegments={5} material={mat.coralGloss}>
          %
        </Text3D>
      </Center>
    );
  return (
    <group>
      <mesh geometry={geo.bag} material={mat.paper} />
      <mesh geometry={geo.handle} material={mat.handle} position={[0, 0.45, 0]} />
    </group>
  );
}

function Floater({ o, index, glass, still }: { o: HeroObject; index: number; glass: boolean; still: boolean }) {
  const ref = useRef<THREE.Group>(null);
  const { pointer } = useThree();
  const phase = index * 1.7;
  useFrame((state, dt) => {
    const g = ref.current;
    if (!g) return;
    const t = state.clock.elapsedTime;
    const grow = still ? 1 : entrance(t, index);
    g.scale.setScalar(o.scale * grow);
    g.visible = grow > 0.01;
    const depth = 1 + o.pos[2] * 0.15;
    const bob = still ? 0 : 1;
    damp3(g.position, [o.pos[0] + pointer.x * 0.25 * depth, o.pos[1] + bob * Math.sin(t * 0.8 + phase) * 0.12 + pointer.y * 0.18 * depth, o.pos[2]], 0.25, dt);
    dampE(g.rotation, [o.rot[0] + bob * Math.sin(t * 0.6 + phase) * 0.12 - pointer.y * 0.25, o.rot[1] + bob * Math.sin(t * 0.5 + phase) * 0.25 + pointer.x * 0.35, o.rot[2]], 0.2, dt);
  });
  return (
    <group ref={ref} position={o.pos} rotation={o.rot} scale={still ? o.scale : 0}>
      <Shape o={o} glass={glass} />
    </group>
  );
}

function Studio() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const env = buildStudioEnvironment(gl);
    scene.environment = env;
    return () => {
      scene.environment = null;
      env.dispose();
    };
  }, [gl, scene]);
  return null;
}

/** `still`: no motion (poster capture). */
export default function HeroScene({ tier, still = false, onReady }: { tier: "high" | "low"; still?: boolean; onReady?: () => void }) {
  const [quality, setQuality] = useState(tier);
  const objects = useMemo(() => objectsFor(quality), [quality]);
  const [active, setActive] = useState(true);
  useEffect(() => {
    const onVis = () => setActive(!document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);
  return (
    <Canvas
      dpr={tier === "high" ? [1, 2] : [1, 1.25]}
      frameloop={active ? "always" : "never"}
      camera={{ position: [0, 0, 8], fov: 38 }}
      gl={{ antialias: true, alpha: true, preserveDrawingBuffer: still, toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.05 }}
      onCreated={() => requestAnimationFrame(() => requestAnimationFrame(() => onReady?.()))}
      eventSource={document.body}
      eventPrefix="client"
    >
      {/* A slow device drops to the low look instead of stuttering (not while capturing the still). */}
      {!still && <PerformanceMonitor onDecline={() => setQuality("low")} onFallback={() => setQuality("low")} flipflops={2} />}
      {!still && <AdaptiveDpr pixelated={false} />}
      <Suspense fallback={null}>
        <Studio />
        {objects.map((o, i) => (
          <Floater key={i} o={o} index={i} glass={quality === "high" && !!o.glass} still={still} />
        ))}
      </Suspense>
    </Canvas>
  );
}
