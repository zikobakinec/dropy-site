import "./styles/site.css";
import { detectTier, readEnv, tierOverride } from "./scene/tier";
import { initTilt } from "./tilt";

// Scroll story value 0..5, written by scroll.ts and read every frame by the 3D scene.
const story = { s: 0 };
const env = readEnv();
const tier = tierOverride(location.search) ?? detectTier(env);
document.documentElement.dataset.tier = tier;

initTilt();

if (!env.reducedMotion) {
  const track = document.querySelector(".marquee-track");
  if (track) {
    for (const child of Array.from(track.children)) {
      const clone = child.cloneNode(true) as HTMLElement;
      clone.setAttribute("aria-hidden", "true");
      if (clone instanceof HTMLAnchorElement) clone.tabIndex = -1;
      clone.querySelectorAll("a").forEach((a) => (a.tabIndex = -1));
      track.appendChild(clone);
    }
  }
  import("./scroll").then(async (m) => {
    // Split only once the web fonts are in, or the line breaks would be measured with the fallback font.
    await document.fonts.ready.catch(() => undefined);
    m.initSmoothScroll();
    m.revealHeadline();
    m.revealTitles();
    m.initReveals();
    if (tier !== "none") m.trackStory(story);
  });
}

if (tier !== "none") {
  const start = () => import("./scene/mount").then((m) => m.mountScene(tier, story));
  if ("requestIdleCallback" in window) requestIdleCallback(start, { timeout: 2000 });
  else setTimeout(start, 600);
}
