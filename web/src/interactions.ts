import gsap from "gsap";

// Desktop-only polish (fine pointer with hover). Loaded with scroll.ts, so it
// never runs with prefers-reduced-motion.
export const clampPx = (v: number, max: number) => Math.max(-max, Math.min(max, v));

const finePointer = () => matchMedia("(hover: hover) and (pointer: fine)").matches;

/** Store buttons lean towards the pointer and spring back when it leaves. */
export function initMagnetic(selector = ".hero .stores .btn, .cta .stores .btn, .top .btn-primary"): void {
  if (!finePointer()) return;
  document.querySelectorAll<HTMLElement>(selector).forEach((el) => {
    const label = el.querySelector<HTMLElement>("span");
    const x = gsap.quickTo(el, "x", { duration: 0.45, ease: "power3.out" });
    const y = gsap.quickTo(el, "y", { duration: 0.45, ease: "power3.out" });
    const lx = label ? gsap.quickTo(label, "x", { duration: 0.45, ease: "power3.out" }) : null;
    const ly = label ? gsap.quickTo(label, "y", { duration: 0.45, ease: "power3.out" }) : null;
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      // Capped at 8 px so a button never slides into its neighbour (gap is 12 px).
      x(clampPx(dx * 0.22, 8));
      y(clampPx(dy * 0.35, 6));
      lx?.(clampPx(dx * 0.1, 4));
      ly?.(clampPx(dy * 0.12, 3));
    });
    el.addEventListener("pointerleave", () => {
      gsap.to(label ? [el, label] : el, { x: 0, y: 0, duration: 0.9, ease: "elastic.out(1, 0.35)", overwrite: true });
    });
  });
}

/**
 * A soft ring that trails the pointer and grows over anything clickable. The
 * native cursor stays visible: replacing it would hurt precision and users
 * who rely on a high-contrast system cursor.
 */
export function initCursor(): void {
  if (!finePointer()) return;
  const ring = document.createElement("div");
  ring.className = "cursor-ring";
  ring.setAttribute("aria-hidden", "true");
  document.body.appendChild(ring);
  const x = gsap.quickTo(ring, "x", { duration: 0.35, ease: "power3.out" });
  const y = gsap.quickTo(ring, "y", { duration: 0.35, ease: "power3.out" });
  const interactive = "a, button, summary, .deal-card, [role='button']";
  window.addEventListener("pointermove", (e) => {
    x(e.clientX);
    y(e.clientY);
    ring.classList.add("is-on");
    ring.classList.toggle("is-hover", !!(e.target as Element | null)?.closest?.(interactive));
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => ring.classList.remove("is-on"));
  window.addEventListener("pointerdown", () => ring.classList.add("is-down"));
  window.addEventListener("pointerup", () => ring.classList.remove("is-down"));
}
