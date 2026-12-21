import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { detectTier, readEnv, tierOverride, type Tier } from "../../../src/scene/tier";

const HeroScene = lazy(() => import("../hero/HeroScene"));
const POSTER = `${import.meta.env.BASE_URL}hero-poster.webp`;

/** A failed WebGL context (old GPU, blocked drivers) must only cost the 3D, never the page: the still stays. */
class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.warn("3D hero off:", error);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function initialTier(): Tier {
  return tierOverride(location.search) ?? detectTier(readEnv());
}

/**
 * The hero's art. First paint is a still of the 3D scene (an image: no WebGL
 * cost, which keeps Lighthouse and slow phones happy). The live scene starts on
 * the first interaction (pointer, touch, wheel, scroll, key), never for
 * reduced motion or without WebGL (tier "none"), as on the landing.
 * ?tier=high|low|none forces a tier and starts at once (QA); &still=1 freezes it (poster capture).
 */
export function HeroArt() {
  const [tier] = useState(initialTier);
  const [started, setStarted] = useState(() => tierOverride(location.search) != null && tier !== "none");
  const [ready, setReady] = useState(false);
  const still = new URLSearchParams(location.search).get("still") === "1";

  useEffect(() => {
    if (tier === "none" || started) return;
    const events = ["pointermove", "pointerdown", "touchstart", "wheel", "scroll", "keydown"] as const;
    const start = () => {
      events.forEach((e) => window.removeEventListener(e, start));
      setStarted(true);
    };
    events.forEach((e) => window.addEventListener(e, start, { passive: true }));
    return () => events.forEach((e) => window.removeEventListener(e, start));
  }, [tier, started]);

  return (
    <div className={ready ? "hero-art is-live" : "hero-art"} aria-hidden="true">
      <div className="hero-stage">
        <img className="hero-poster" src={POSTER} alt="" width={1000} height={920} fetchPriority="high" decoding="async" />
        {started && tier !== "none" && (
          <div id="hero-scene">
            <SceneBoundary>
              <Suspense fallback={null}>
                <HeroScene tier={tier} still={still} onReady={() => setReady(true)} />
              </Suspense>
            </SceneBoundary>
          </div>
        )}
      </div>
    </div>
  );
}
