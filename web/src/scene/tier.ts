export type Tier = "high" | "low" | "none";
export interface TierEnv { webgl: boolean; reducedMotion: boolean; cores?: number; memoryGb?: number; width: number }

export const OBJECTS = { high: 16, low: 9, none: 0 } as const;

/** none = static CSS fallback; low = fewer objects, no shadows, capped DPR. */
export function detectTier(e: TierEnv): Tier {
  if (!e.webgl || e.reducedMotion) return "none";
  if ((e.cores ?? 8) <= 4 || (e.memoryGb ?? 8) <= 4 || e.width < 768) return "low";
  return "high";
}

/** Debug switch: ?tier=high|low|none forces a tier (QA on any device). */
export function tierOverride(search: string): Tier | null {
  const v = new URLSearchParams(search).get("tier");
  return v === "high" || v === "low" || v === "none" ? v : null;
}

export function readEnv(): TierEnv {
  // Feature check only: creating a throwaway WebGL context here cost ~1 s of
  // main thread on GPU-less devices (Lighthouse). If a real context fails later,
  // the canvas just stays empty over the static page.
  const webgl = typeof window.WebGL2RenderingContext === "function";
  const nav = navigator as Navigator & { deviceMemory?: number };
  return {
    webgl,
    reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
    cores: nav.hardwareConcurrency,
    memoryGb: nav.deviceMemory,
    width: window.innerWidth,
  };
}
