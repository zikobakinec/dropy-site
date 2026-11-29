import "./styles/site.css";
import { detectTier, readEnv, tierOverride } from "./scene/tier";
import { initTilt } from "./tilt";
import { initLogos } from "./logos";

// Scroll story value 0..5, written by scroll.ts and read every frame by the 3D scene.
const story = { s: 0 };
const env = readEnv();
const tier = tierOverride(location.search) ?? detectTier(env);
document.documentElement.dataset.tier = tier;

/** Lets the browser paint and handle input between setup steps (keeps each task short). */
const yieldToMain = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
const whenIdle = (fn: () => void) => ("requestIdleCallback" in window ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 300));

initTilt();

if (!env.reducedMotion) {
  import("./scroll").then(async (m) => {
    // Split only once the web fonts are in, or the line breaks would be measured with the fallback font.
    await document.fonts.ready.catch(() => undefined);
    m.revealHeadline(); // above the fold: first
    await yieldToMain();
    m.initSmoothScroll();
    m.initMagnetic();
    m.initCursor();
    await yieldToMain();
    m.revealTitles();
    await yieldToMain();
    m.initReveals();
    await yieldToMain();
    if (tier !== "none") m.trackStory(story);
  });
}

// The store marquee is far below the fold: duplicate its chips for the seamless
// loop (motion only) and check logo sharpness when the browser is idle.
whenIdle(async () => {
  const track = document.querySelector(".marquee-track");
  if (!track) return;
  initLogos(track);
  if (env.reducedMotion) return;
  // ~100 chips: cloned in small batches so no single task blocks input.
  const originals = Array.from(track.children);
  for (let i = 0; i < originals.length; i += 20) {
    const clones = originals.slice(i, i + 20).map((child) => {
      const clone = child.cloneNode(true) as HTMLElement;
      clone.setAttribute("aria-hidden", "true");
      if (clone instanceof HTMLAnchorElement) clone.tabIndex = -1;
      clone.querySelectorAll("a").forEach((a) => (a.tabIndex = -1));
      return clone;
    });
    track.append(...clones);
    clones.forEach((c) => initLogos(c));
    await yieldToMain();
  }
});

// The 3D layer starts on the first interaction (pointer, touch, wheel, scroll
// or key): until then the page is plain static HTML, so loading and first
// paint carry no WebGL cost. ?tier=... (QA) starts it right away.
if (tier !== "none") {
  const events = ["pointermove", "pointerdown", "touchstart", "wheel", "scroll", "keydown"] as const;
  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    events.forEach((e) => window.removeEventListener(e, start));
    // Loader only if the scene is not up within 400 ms; it never covers content.
    const slow = setTimeout(() => document.documentElement.classList.add("scene-loading"), 400);
    window.addEventListener("scene-ready", () => {
      clearTimeout(slow);
      document.documentElement.classList.remove("scene-loading");
    }, { once: true });
    import("./scene/mount").then((m) => m.mountScene(tier, story));
  };
  events.forEach((e) => window.addEventListener(e, start, { passive: true }));
  if (tierOverride(location.search)) start();
}
