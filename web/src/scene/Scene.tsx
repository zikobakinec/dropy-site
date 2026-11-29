import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { AdaptiveDpr, Center, PerformanceMonitor, Text3D } from "@react-three/drei";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { blobTexture, geo, mat } from "./geometry";
import { buildStudioEnvironment } from "./studio";
import { blobOnBackdrop, heroOf, makeSlots, type Slot } from "./layout";
import { cameraZ, objectPose, ranks } from "./story";
import { Phone } from "./Phone";
import { damp, damp3, dampE } from "maath/easing";
import { OBJECTS } from "./tier";
import { COLORS } from "../ui/tokens";
import digits from "./fonts/manrope-800-digits.typeface.json";

// Postprocessing is the heaviest part of the scene and only runs on the high
// tier, so it lives in its own chunk, fetched after the scene is on screen.
const Effects = lazy(() => import("./Effects"));
const GlassMaterial = lazy(() => import("./high").then((m) => ({ default: m.GlassMaterial })));
const BackdropShadows = lazy(() => import("./high").then((m) => ({ default: m.BackdropShadows })));

export type Quality = "high" | "low";
export interface SceneProps { tier: Quality; story: { s: number } }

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

interface FloaterProps { slot: Slot; order: number; count: number; rank: number; ofKind: number; story: { s: number }; glass: boolean; blob: THREE.Texture | null }

function Floater({ slot, order, count, rank, ofKind, story, glass, blob }: FloaterProps) {
  const ref = useRef<THREE.Group>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const { pointer, viewport } = useThree();
  // Each object floats on its own two frequencies, so the hero never looks like a loop.
  const f1 = 0.55 + (slot.phase % 1) * 0.5, f2 = 0.31 + ((slot.phase * 3.7) % 1) * 0.4;
  useFrame((state, dt) => {
    const g = ref.current;
    if (!g) return;
    const narrow = viewport.aspect < 1;
    const pose = objectPose(heroOf(slot, narrow), slot.kind, rank, ofKind, order, count, story.s, narrow);
    const t = state.clock.elapsedTime;
    const free = pose.free;
    // Pointer pull is stronger for nearer objects (parallax); everything springs back with maath damping.
    const depth = 1 + pose.pos[2] * 0.12;
    const target: [number, number, number] = [
      pose.pos[0] + free * (Math.sin(t * f2 + slot.phase) * 0.18 + pointer.x * 0.45 * depth),
      pose.pos[1] + free * (Math.sin(t * f1 + slot.phase) * 0.2 + pointer.y * 0.3 * depth),
      pose.pos[2] + free * Math.sin(t * f2 * 0.7 + slot.phase) * 0.25,
    ];
    damp3(g.position, target, free > 0.5 ? 0.45 : 0.14, dt);
    damp(g.scale, "x", slot.scale * pose.scale, 0.12, dt);
    g.scale.y = g.scale.z = g.scale.x;
    g.visible = g.scale.x > 0.01;
    let rx: number, ry: number, rz: number;
    if (slot.kind === "tag") {
      rx = Math.sin(t * f1 + slot.phase) * 0.3 + pointer.y * 0.35;
      ry = Math.sin(t * f2 + slot.phase) * 0.55 + pointer.x * 0.45;
      rz = Math.sin(t * 0.4 + slot.phase) * 0.18;
    } else {
      rx = slot.spin[0] + t * 0.15 * f1 + pointer.y * 0.4;
      ry = slot.spin[1] + t * 0.2 * f2 + pointer.x * 0.5;
      rz = 0;
    }
    // In rows and in flight the objects calm down and turn their face to the camera.
    dampE(g.rotation, [rx * free + 0.08 * (1 - free), ry * free - 0.35 * (1 - free), rz * free], free > 0.5 ? 0.08 : 0.2, dt);
    const sh = shadow.current;
    if (sh) {
      // Baked blob on the backdrop, right behind the object as the camera sees it,
      // nudged down-right; softer and fainter the further the object floats from it.
      const [bx, by, bscale] = blobOnBackdrop(g.position.x, g.position.y, g.position.z, state.camera.position.z, BACKDROP_Z);
      const gap = g.position.z - BACKDROP_Z;
      sh.position.set(bx + SHADOW_OFFSET[0] * gap * 0.2, by + SHADOW_OFFSET[1] * gap * 0.2, BACKDROP_Z);
      sh.scale.setScalar(g.scale.x * bscale * (1.2 + gap * 0.08));
      sh.visible = g.visible;
      (sh.material as THREE.MeshBasicMaterial).opacity = Math.max(0.06, 0.32 - gap * 0.04);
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

/** Dolly-in while the phone turns to the camera at the end of the story. */
function CameraRig({ story }: { story: { s: number } }) {
  useFrame((state, dt) => {
    damp(state.camera.position, "z", cameraZ(story.s, state.viewport.aspect < 1), 0.25, dt);
  });
  return null;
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

export function Scene({ tier, story }: SceneProps) {
  const [quality, setQuality] = useState<Quality>(tier);
  const count = OBJECTS[quality];
  const slots = useMemo(() => makeSlots(OBJECTS[tier]), [tier]);
  const live = useMemo(() => slots.slice(0, count), [slots, count]);
  const kinds = useMemo(() => ranks(live), [live]);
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
      gl={{ antialias: !high, alpha: true, powerPreference: "high-performance", toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.05 }}
      onCreated={() => requestAnimationFrame(() => requestAnimationFrame(() => window.dispatchEvent(new Event("scene-ready"))))}
      eventSource={document.body}
      eventPrefix="client"
    >
      {/* A slow device drops to the low look for the rest of the visit instead of stuttering. */}
      <PerformanceMonitor onDecline={() => setQuality("low")} flipflops={2} onFallback={() => setQuality("low")} />
      <AdaptiveDpr pixelated={false} />
      <Suspense fallback={null}>
        <Studio />
        <CameraRig story={story} />
        <Phone story={story} count={count} />
        {live.map((s, i) => (
          <Floater key={i} slot={s} order={i} count={count} rank={kinds.rank[i]!} ofKind={kinds.perKind[s.kind]} story={story} glass={high && glassIdx.has(i)} blob={blob} />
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
