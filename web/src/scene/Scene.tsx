import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { AdaptiveDpr, Center, PerformanceMonitor, Text3D } from "@react-three/drei";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { blobTexture, geo, mat } from "./geometry";
import { buildStudioEnvironment } from "./studio";
import { blobOnBackdrop, heroOf, makeSlots, targetAt, type Slot } from "./layout";
import { OBJECTS } from "./tier";
import { COLORS } from "../ui/tokens";
import digits from "./fonts/manrope-800-digits.typeface.json";

// Postprocessing is the heaviest part of the scene and only runs on the high
// tier, so it lives in its own chunk, fetched after the scene is on screen.
const Effects = lazy(() => import("./Effects"));
const GlassMaterial = lazy(() => import("./high").then((m) => ({ default: m.GlassMaterial })));
const BackdropShadows = lazy(() => import("./high").then((m) => ({ default: m.BackdropShadows })));

export type Quality = "high" | "low";
export interface SceneProps { tier: Quality; progress: { current: number } }

// Shadows fall on an invisible "page" behind the objects, offset down-right as
// if lit from the top-left, so the objects read as floating above the site.
const BACKDROP_Z = -5;
const SHADOW_OFFSET: [number, number] = [0.35, -0.45];
const font = digits as unknown as Parameters<typeof Text3D>[0]["font"];

function Label({ text, flip = false }: { text: string; flip?: boolean }) {
  return (
    <group position={[-0.15, 0, flip ? -0.07 : 0.07]} rotation={[0, flip ? Math.PI : 0, 0]}>
      <Center>
        <Text3D font={font} size={0.21} height={0.03} curveSegments={5} bevelEnabled bevelSize={0.006} bevelThickness={0.008} bevelSegments={2} letterSpacing={-0.01} material={mat.label}>
          {text}
        </Text3D>
      </Center>
    </group>
  );
}

function Shape({ slot, glass }: { slot: Slot; glass: boolean }) {
  if (slot.kind === "tag")
    return (
      <group>
        {glass ? (
          <mesh geometry={geo.tag}>
            {/* Plain coral until the glass chunk arrives. */}
            <Suspense fallback={<primitive object={mat.coral} attach="material" />}>
              <GlassMaterial />
            </Suspense>
          </mesh>
        ) : (
          <mesh geometry={geo.tag} material={slot.label === "-50%" ? mat.teal : mat.coral} />
        )}
        <Label text={slot.label} />
        <Label text={slot.label} flip />
      </group>
    );
  if (slot.kind === "percent")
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

function Floater({ slot, i, count, progress, glass, blob }: { slot: Slot; i: number; count: number; progress: { current: number }; glass: boolean; blob: THREE.Texture | null }) {
  const ref = useRef<THREE.Group>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const { pointer, viewport } = useThree();
  useFrame((state, dt) => {
    const g = ref.current;
    if (!g) return;
    const narrow = viewport.aspect < 1;
    const [x, y, z] = targetAt(slot, i, count, progress.current, narrow);
    const k = 1 - Math.exp(-dt * 3);
    const t = state.clock.elapsedTime;
    g.position.x += (x + pointer.x * 0.3 - g.position.x) * k;
    g.position.y += (y + Math.sin(t * 0.8 + slot.phase) * 0.15 + pointer.y * 0.2 - g.position.y) * k;
    g.position.z += (z - g.position.z) * k;
    if (slot.kind === "tag") {
      g.rotation.x = Math.sin(t * 0.6 + slot.phase) * 0.25 + pointer.y * 0.3;
      g.rotation.y = Math.sin(t * 0.5 + slot.phase) * 0.45 + pointer.x * 0.4;
      g.rotation.z = Math.sin(t * 0.4 + slot.phase) * 0.15;
    } else {
      g.rotation.x = slot.spin[0] + t * 0.15 + pointer.y * 0.4;
      g.rotation.y = slot.spin[1] + t * 0.2 + pointer.x * 0.5;
    }
    const s = shadow.current;
    if (s) {
      // Baked blob on the backdrop, right behind the object as the camera sees it,
      // nudged down-right; softer and fainter the further the object floats from it.
      const [bx, by, bscale] = blobOnBackdrop(g.position.x, g.position.y, g.position.z, state.camera.position.z, BACKDROP_Z);
      const gap = g.position.z - BACKDROP_Z;
      s.position.set(bx + SHADOW_OFFSET[0] * gap * 0.2, by + SHADOW_OFFSET[1] * gap * 0.2, BACKDROP_Z);
      s.scale.setScalar(slot.scale * bscale * (1.2 + gap * 0.08));
      (s.material as THREE.MeshBasicMaterial).opacity = Math.max(0.06, 0.32 - gap * 0.04);
    }
  });
  return (
    <>
      <group ref={ref} position={heroOf(slot, window.innerWidth < window.innerHeight)} scale={slot.scale}>
        <Shape slot={slot} glass={glass} />
      </group>
      {blob && (
        <mesh ref={shadow} geometry={geo.blob}>
          <meshBasicMaterial map={blob} transparent depthWrite={false} toneMapped={false} />
        </mesh>
      )}
    </>
  );
}

/** Warm studio light from glowing panels (no HDR file to download), prefiltered once. */
function Studio() {
  const gl = useThree((st) => st.gl);
  const scene = useThree((st) => st.scene);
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

export function Scene({ tier, progress }: SceneProps) {
  const [quality, setQuality] = useState<Quality>(tier);
  const count = OBJECTS[quality];
  const slots = useMemo(() => makeSlots(OBJECTS[tier]), [tier]);
  const glassIdx = useMemo(() => new Set(slots.flatMap((s, i) => (s.kind === "tag" ? [i] : [])).slice(0, 2)), [slots]);
  const blob = useMemo(() => (quality === "low" ? blobTexture() : null), [quality]);
  const [active, setActive] = useState(true);

  // Stop rendering in a background tab.
  useEffect(() => {
    const onVis = () => setActive(!document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);
  useEffect(() => () => blob?.dispose(), [blob]);

  const high = quality === "high";
  return (
    <Canvas
      dpr={tier === "high" ? [1, 2] : [1, 1.25]}
      frameloop={active ? "always" : "never"}
      camera={{ position: [0, 0, 8], fov: 40 }}
      gl={{ antialias: !high, alpha: true, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
      eventSource={document.body}
      eventPrefix="client"
    >
      {/* A slow device drops to the low look for the rest of the visit instead of stuttering. */}
      <PerformanceMonitor onDecline={() => setQuality("low")} flipflops={2} onFallback={() => setQuality("low")} />
      <AdaptiveDpr pixelated={false} />
      <Suspense fallback={null}>
        <Studio />
        {slots.slice(0, count).map((s, i) => (
          <Floater key={i} slot={s} i={i} count={count} progress={progress} glass={high && glassIdx.has(i)} blob={blob} />
        ))}
      </Suspense>
      {high && (
        <Suspense fallback={null}>
          <BackdropShadows position={[SHADOW_OFFSET[0], SHADOW_OFFSET[1], BACKDROP_Z]} />
          <Effects />
        </Suspense>
      )}
    </Canvas>
  );
}
