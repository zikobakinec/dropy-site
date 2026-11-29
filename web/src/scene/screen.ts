import * as THREE from "three";
import { COLORS } from "../ui/tokens";

// Placeholder app UI for the phone screen, drawn in code in brand colours
// until a real app screenshot is provided (then load it with TextureLoader
// and keep the same repeat/offset scrolling). Taller than the screen, so the
// deal list can scroll with the story.
export const SCREEN_W = 512;
export const SCREEN_H = 1600;
/** Visible fraction of the texture height for a 1.36 × 2.92 screen. */
export const SCREEN_VISIBLE = (SCREEN_W / (1.36 / 2.92)) / SCREEN_H;

const CARDS: [string, string, string][] = [
  ["-30%", "#f6c8b8", "Kontakt"], ["-50%", "#bfdcd9", "Bravo"], ["-20%", COLORS.paper, "Araz"], ["-40%", "#f6c8b8", "Irshad"],
  ["-70%", "#bfdcd9", "LC Waikiki"], ["-25%", COLORS.paper, "Bazarstore"], ["-35%", "#f6c8b8", "Baku Electronics"], ["-60%", "#bfdcd9", "Rossmann"],
  ["-15%", COLORS.paper, "OBA"], ["-45%", "#f6c8b8", "Soliton"], ["-30%", "#bfdcd9", "Decathlon"], ["-55%", COLORS.paper, "Tamstore"],
];

function round(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function drawScreen(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext("2d")!;
  const sans = '"Manrope Variable", Arial, sans-serif';
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  // status bar + header
  ctx.fillStyle = COLORS.foreground;
  ctx.font = `700 22px ${sans}`;
  ctx.fillText("9:41", 36, 52);
  ctx.fillStyle = COLORS.primary;
  round(ctx, 32, 92, 56, 56, 16);
  ctx.fill();
  ctx.fillStyle = COLORS.foreground;
  ctx.font = `800 34px ${sans}`;
  ctx.fillText("Dropy.az", 104, 132);
  // search
  ctx.fillStyle = "#ffffff";
  round(ctx, 32, 176, SCREEN_W - 64, 60, 30);
  ctx.fill();
  ctx.fillStyle = "#9a9fae";
  ctx.font = `600 22px ${sans}`;
  ctx.fillText("Endirim axtar…", 64, 214);
  // category chips
  let x = 32;
  ["Market", "Geyim", "Elektronika"].forEach((label, i) => {
    ctx.font = `700 20px ${sans}`;
    const w = ctx.measureText(label).width + 40;
    ctx.fillStyle = i === 0 ? COLORS.primary : "#ffffff";
    round(ctx, x, 262, w, 46, 23);
    ctx.fill();
    ctx.fillStyle = i === 0 ? "#ffffff" : COLORS.foreground;
    ctx.fillText(label, x + 20, 292);
    x += w + 12;
  });
  // deal grid, 2 columns
  const cw = (SCREEN_W - 64 - 20) / 2, ch = 300;
  CARDS.forEach(([badge, tint, store], i) => {
    const cx = 32 + (i % 2) * (cw + 20), cy = 336 + Math.floor(i / 2) * (ch + 20);
    ctx.fillStyle = "#ffffff";
    round(ctx, cx, cy, cw, ch, 22);
    ctx.fill();
    ctx.fillStyle = tint;
    round(ctx, cx + 12, cy + 12, cw - 24, 170, 16);
    ctx.fill();
    ctx.fillStyle = i % 4 === 1 ? COLORS.accent : COLORS.primary;
    round(ctx, cx + 22, cy + 22, 86, 38, 19);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 22px ${sans}`;
    ctx.fillText(badge, cx + 34, cy + 49);
    ctx.fillStyle = COLORS.accent;
    ctx.font = `700 18px ${sans}`;
    ctx.fillText(store, cx + 16, cy + 216);
    ctx.fillStyle = "#d9d3c8";
    round(ctx, cx + 16, cy + 232, cw - 48, 14, 7);
    ctx.fill();
    round(ctx, cx + 16, cy + 256, cw - 90, 14, 7);
    ctx.fill();
  });
}

export function screenTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = SCREEN_W;
  canvas.height = SCREEN_H;
  drawScreen(canvas);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(1, SCREEN_VISIBLE);
  tex.offset.set(0, 1 - SCREEN_VISIBLE);
  // Redraw once the brand font is in, so the screen text matches the site.
  document.fonts?.ready.then(() => {
    drawScreen(canvas);
    tex.needsUpdate = true;
  });
  return tex;
}

/** Scroll 0..1 → texture offset: 0 shows the top of the app, 1 the bottom of the list. */
export function screenOffset(scroll: number): number {
  return (1 - SCREEN_VISIBLE) * (1 - Math.min(1, Math.max(0, scroll)));
}
