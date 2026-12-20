// Same image proxy as the app (dropy-aqreqator apps/mobile/src/lib/image-url.ts):
// wsrv.nl resizes the stores' full-size photos to the size shown and serves
// WebP from Cloudflare's edge. `default=1` redirects to the original when the
// proxy cannot fetch it, so a store that blocks the proxy still shows its photo.
export const IMAGE_PROXY = "https://wsrv.nl/";

/** Widths in physical pixels: the CSS size on a desktop grid times ~2 (retina). */
export const THUMB_WIDTH = { logo: 160, card: 520, wide: 900, full: 1200 } as const;
export type ThumbSize = keyof typeof THUMB_WIDTH;

export function thumbUrl(uri: string, size?: ThumbSize): string;
export function thumbUrl(uri: string | undefined, size?: ThumbSize): string | undefined;
export function thumbUrl(uri: string | undefined, size: ThumbSize = "card"): string | undefined {
  if (!uri || !/^https?:\/\//i.test(uri) || uri.startsWith(IMAGE_PROXY)) return uri;
  return `${IMAGE_PROXY}?url=${encodeURIComponent(uri)}&w=${THUMB_WIDTH[size]}&we&output=webp&q=78&default=1`;
}
