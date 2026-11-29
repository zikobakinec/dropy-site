import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger, SplitText);

export { initMagnetic, initCursor } from "./interactions";

// Everything in this file runs only without prefers-reduced-motion (see main.ts).

/**
 * Smooth wheel scrolling on desktop, driven by GSAP's ticker so ScrollTrigger
 * and Lenis never disagree about the scroll position. Touch devices keep
 * native scrolling (Lenis does not hijack touch by default: syncTouch off).
 */
export function initSmoothScroll(): Lenis | null {
  if (matchMedia("(pointer: coarse)").matches) return null;
  const lenis = new Lenis({ autoRaf: false, anchors: true, lerp: 0.11 });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  return lenis;
}

/** Fade-up for every .reveal block (section titles get their own line reveal). */
export function initReveals(): void {
  gsap.utils.toArray<HTMLElement>(".reveal").forEach((el) => {
    if (el.matches(".h2")) return;
    gsap.from(el, { y: 36, opacity: 0, duration: 0.8, ease: "power2.out", scrollTrigger: { trigger: el, start: "top 88%", once: true } });
  });
}

/** Headline: characters rise out of word masks on load, then the coral underline draws under "endirimlər". */
export function revealHeadline(): void {
  const h1 = document.querySelector<HTMLElement>(".hero h1");
  if (!h1) return;
  const split = SplitText.create(h1, { type: "words,chars", mask: "words", aria: "auto" });
  document.documentElement.classList.add("h1-ready");
  gsap.from(split.chars, {
    yPercent: 115,
    duration: 0.95,
    ease: "power4.out",
    stagger: 0.016,
    onComplete: () => h1.querySelector("em")?.classList.add("drawn"),
  });
}

/** Section titles: each line slides up out of its own mask when it scrolls in. */
export function revealTitles(): void {
  gsap.utils.toArray<HTMLElement>("main .h2").forEach((el) => {
    const split = SplitText.create(el, { type: "lines", mask: "lines", aria: "auto" });
    gsap.from(split.lines, { yPercent: 105, duration: 0.9, ease: "power3.out", stagger: 0.08, scrollTrigger: { trigger: el, start: "top 88%", once: true } });
  });
}

/**
 * Story value s = 0..5 for the 3D scene (see scene/story.ts), built from five
 * back-to-back scroll segments: hero → step 1 → step 2 → step 3 → leaving #how.
 * s is the sum of the segments' progress, so it only depends on scroll position.
 */
export function trackStory(story: { s: number }): void {
  const steps = gsap.utils.toArray<HTMLElement>("#how .step");
  const at = "top 55%", until = "bottom 55%";
  const segments: ScrollTrigger.Vars[] = [
    { trigger: "#top", start: "top top", endTrigger: steps[0] ?? "#how", end: at },
    { trigger: steps[0], start: at, end: until },
    { trigger: steps[1], start: at, end: until },
    { trigger: steps[2], start: at, end: until },
    { trigger: steps[2] ?? "#how", start: until, endTrigger: "#deals", end: "top 25%" },
  ];
  const parts = segments.map(() => 0);
  segments.forEach((vars, i) => {
    const set = (st: ScrollTrigger) => {
      parts[i] = st.progress;
      story.s = parts.reduce((a, b) => a + b, 0);
    };
    ScrollTrigger.create({ ...vars, onUpdate: set, onRefresh: set });
  });
  gsap.to("#scene", { opacity: 0.15, ease: "none", scrollTrigger: { trigger: "#deals", start: "top bottom", end: "top 30%", scrub: true } });
}
