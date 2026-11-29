import * as THREE from "three";
import { COLORS } from "../ui/tokens";

// The phone screen shows today's real deals: the same cards the page renders
// in "Bu günün endirimləri" (refreshed by seo/generate.mjs several times a
// day), drawn in the app's layout. Photos come through wsrv.nl, which sends
// CORS headers, so they can be drawn into the canvas. A photo that fails, or
// a page without deal cards, falls back to a tinted block. The canvas is
// taller than the screen, so the list can scroll with the story.
const SCALE = 2; // 1024 px wide: sharp on a large phone mesh
export const SCREEN_W = 512;
export const SCREEN_H = 1640;
/** Visible fraction of the texture height for a 1.36 × 2.92 screen. */
export const SCREEN_VISIBLE = (SCREEN_W / (1.36 / 2.92)) / SCREEN_H;

export interface ScreenDeal { badge: string; store: string; title: string; image?: string }

const TINTS = ["#f6c8b8", "#bfdcd9", COLORS.paper];
const FALLBACK: ScreenDeal[] = [
  ["-30%", "Kontakt"], ["-50%", "Bravo"], ["-20%", "Araz"], ["-40%", "Irshad"],
  ["-70%", "LC Waikiki"], ["-25%", "Bazarstore"], ["-35%", "Baku Electronics"], ["-60%", "Rossmann"],
].map(([badge, store]) => ({ badge: badge!, store: store!, title: "" }));

/** Deals as the page shows them (8 landing cards), or the placeholder list when there are fewer than 4. */
export function readDeals(root: ParentNode = document): ScreenDeal[] {
  const deals = Array.from(root.querySelectorAll<HTMLElement>("#deals .deal-card")).slice(0, 8).map((card) => ({
    badge: card.querySelector(".deal-badge")?.textContent?.trim() || "Endirim",
    store: card.querySelector(".deal-store")?.textContent?.trim() || "",
    title: card.querySelector(".deal-title")?.textContent?.trim() || "",
    image: card.querySelector<HTMLImageElement>(".deal-img img")?.src || undefined,
  }));
  return deals.length >= 4 ? deals : FALLBACK;
}

/** Cuts text to fit `max` px, ending with "…" when it had to be cut. */
export function fitText(ctx: Pick<CanvasRenderingContext2D, "measureText">, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

/** Word-wraps text into at most `n` lines of `max` px; the last line ends with "…" if text remains. */
export function wrapLines(ctx: Pick<CanvasRenderingContext2D, "measureText">, text: string, max: number, n: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let i = 0;
  while (i < words.length && lines.length < n) {
    let line = words[i++]!;
    while (i < words.length && ctx.measureText(`${line} ${words[i]}`).width <= max) line += ` ${words[i++]}`;
    lines.push(line);
  }
  if (i < words.length) lines[lines.length - 1] = fitText(ctx, `${lines[lines.length - 1]} ${words.slice(i).join(" ")}`, max);
  return lines.map((l) => fitText(ctx, l, max));
}

function round(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Draws `img` to cover the box (like object-fit: cover). */
function cover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const iw = img.naturalWidth * s, ih = img.naturalHeight * s;
  ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
}

export function drawScreen(canvas: HTMLCanvasElement, deals: ScreenDeal[], photos: (HTMLImageElement | null)[]): void {
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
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
  ctx.fillStyle = "#8a90a0";
  ctx.font = `600 22px ${sans}`;
  ctx.fillText("Endirim axtar…", 64, 214);
  // category chips
  let x = 32;
  ["Hamısı", "Market", "Geyim", "Elektronika"].forEach((label, i) => {
    ctx.font = `700 20px ${sans}`;
    const w = ctx.measureText(label).width + 36;
    if (x + w > SCREEN_W - 16) return;
    ctx.fillStyle = i === 0 ? COLORS.primary : "#ffffff";
    round(ctx, x, 262, w, 46, 23);
    ctx.fill();
    ctx.fillStyle = i === 0 ? "#ffffff" : COLORS.foreground;
    ctx.fillText(label, x + 18, 292);
    x += w + 10;
  });
  // deal grid, 2 columns
  const cw = (SCREEN_W - 64 - 20) / 2, ch = 304;
  deals.forEach((d, i) => {
    const cx = 32 + (i % 2) * (cw + 20), cy = 336 + Math.floor(i / 2) * (ch + 20);
    ctx.fillStyle = "#ffffff";
    round(ctx, cx, cy, cw, ch, 22);
    ctx.fill();
    const ix = cx + 10, iy = cy + 10, iw = cw - 20, ih = 186;
    ctx.save();
    round(ctx, ix, iy, iw, ih, 16);
    ctx.clip();
    ctx.fillStyle = TINTS[i % TINTS.length]!;
    ctx.fillRect(ix, iy, iw, ih);
    const photo = photos[i];
    if (photo) cover(ctx, photo, ix, iy, iw, ih);
    ctx.restore();
    // badge
    ctx.font = `800 21px ${sans}`;
    const bw = ctx.measureText(d.badge).width + 26;
    ctx.fillStyle = "#c4451f";
    round(ctx, ix + 10, iy + 10, bw, 36, 18);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillText(d.badge, ix + 23, iy + 35);
    // store + title (2 lines)
    ctx.fillStyle = COLORS.accent;
    ctx.font = `700 17px ${sans}`;
    ctx.fillText(fitText(ctx, d.store, iw), cx + 14, cy + 222);
    ctx.fillStyle = COLORS.foreground;
    ctx.font = `600 18px ${sans}`;
    if (d.title) {
      wrapLines(ctx, d.title, iw, 2).forEach((l, k) => ctx.fillText(l, cx + 14, cy + 250 + k * 24));
    } else {
      ctx.fillStyle = "#d9d3c8";
      round(ctx, cx + 14, cy + 240, cw - 48, 14, 7);
      ctx.fill();
    }
  });
}

export function screenTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = SCREEN_W * SCALE;
  canvas.height = SCREEN_H * SCALE;
  const deals = readDeals();
  const photos: (HTMLImageElement | null)[] = deals.map(() => null);
  const tex = new THREE.CanvasTexture(canvas);
  const redraw = () => {
    drawScreen(canvas, deals, photos);
    tex.needsUpdate = true;
  };
  redraw();
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(1, SCREEN_VISIBLE);
  tex.offset.set(0, 1 - SCREEN_VISIBLE);
  // Real photos: CORS-enabled loads only, so a photo can never taint the canvas.
  deals.forEach((d, i) => {
    if (!d.image) return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => {
      photos[i] = img;
      redraw();
    };
    img.src = d.image;
  });
  // Redraw once the brand font is in, so the screen text matches the site.
  document.fonts?.ready.then(redraw);
  return tex;
}

/** Scroll 0..1 → texture offset: 0 shows the top of the app, 1 the bottom of the list. */
export function screenOffset(scroll: number): number {
  return (1 - SCREEN_VISIBLE) * (1 - Math.min(1, Math.max(0, scroll)));
}
