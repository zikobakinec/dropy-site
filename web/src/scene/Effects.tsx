import { useThree } from "@react-three/fiber";
import { Bloom, EffectComposer, SMAA, SSAO, ToneMapping } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import { useLayoutEffect } from "react";
import * as THREE from "three";

/**
 * High tier only (own chunk). Tone mapping moves from the renderer into the
 * effect chain so bloom and AO work on linear HDR values. The vignette is a CSS
 * gradient on #scene instead of an effect: on a transparent canvas a vignette
 * pass would darken the page edges only where an object happens to be.
 */
export default function Effects() {
  const gl = useThree((s) => s.gl);
  useLayoutEffect(() => {
    const prev = gl.toneMapping;
    gl.toneMapping = THREE.NoToneMapping;
    return () => {
      gl.toneMapping = prev;
    };
  }, [gl]);
  return (
    <EffectComposer multisampling={0} frameBufferType={THREE.HalfFloatType} enableNormalPass>
      <SSAO samples={16} rings={4} radius={0.12} intensity={18} luminanceInfluence={0.6} worldDistanceThreshold={6} worldDistanceFalloff={1} worldProximityThreshold={0.6} worldProximityFalloff={0.3} color={new THREE.Color("#3a2a26")} />
      {/* Threshold above 1: only HDR highlights (label glow, screen flash) bloom, never the lit screen or paper. */}
      <Bloom mipmapBlur luminanceThreshold={1.05} luminanceSmoothing={0.04} intensity={0.45} />
      <ToneMapping mode={ToneMappingMode.NEUTRAL} />
      <SMAA />
    </EffectComposer>
  );
}
