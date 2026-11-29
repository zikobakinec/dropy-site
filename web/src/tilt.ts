/**
 * Deal cards: subtle 3D tilt plus a light sheen that follows the pointer
 * (CSS reads --mx/--my). Skipped on touch screens and with reduced motion.
 */
export function initTilt(root: ParentNode = document): void {
  if (matchMedia("(hover: none), (prefers-reduced-motion: reduce)").matches) return;
  root.querySelectorAll<HTMLElement>(".deal-card").forEach((el) => {
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      const { rx, ry } = tiltAngles(px, py);
      el.style.transform = `perspective(700px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-4px)`;
      el.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
      el.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
    });
    el.addEventListener("pointerleave", () => {
      el.style.transform = "";
    });
  });
}

/** Pointer position inside the card (0..1 each) → tilt in degrees; the card leans towards the pointer. */
export function tiltAngles(px: number, py: number): { rx: number; ry: number } {
  const x = Math.min(1, Math.max(0, px)) - 0.5;
  const y = Math.min(1, Math.max(0, py)) - 0.5;
  return { rx: -y * 8, ry: x * 10 };
}
