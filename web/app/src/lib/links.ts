// Site paths (under the router's /app basename) and the outside links.
function withQuery(path: string, params: Record<string, string | null | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
  const text = q.toString();
  return text ? `${path}?${text}` : path;
}

export const paths = {
  home: "/",
  search: (q?: string) => (q ? `/axtaris?q=${encodeURIComponent(q)}` : "/axtaris"),
  category: (slug: string) => `/kateqoriya/${encodeURIComponent(slug)}`,
  deal: (id: string) => `/kampaniya/${encodeURIComponent(id)}`,
  store: (slug: string) => `/magaza/${encodeURIComponent(slug)}`,
  stores: "/magazalar",
  saved: "/yaddas",
  profile: "/profil",
  /** The products several stores sell: all, or a shelf's, or by a word. The names are the app's. */
  compareList: (p: { shelf?: string | null; sub?: string | null; q?: string } = {}) => withQuery("/muqayise", p),
  /** One product at every store: by its key, or a phone by the text it was found with (v = its version). */
  compare: (p: { k?: string; q?: string; v?: string }) => withQuery("/harada-ucuzdur", p),
  /** One store's product that has no deal page: "deal:<id>" of a market's catalog, or its address. */
  product: (url: string) => withQuery("/mehsul", { u: url }),
} as const;

/** The deal's small page made for chats: a picture and a title, and it opens in the app too (audit A6-02). */
export const shareUrl = (dealId: string) => `https://dropy.az/a/k/${encodeURIComponent(dealId)}/`;

// /az/ in the App Store link is required (owner, 2026-12).
export const APP_STORE_URL = "https://apps.apple.com/az/app/id6819821532";
// With the site's name, so that Play's report shows what came from here (2026-12-25).
export const PLAY_URL =
  "https://play.google.com/store/apps/details?id=az.endirim.aqreqatoru&referrer=utm_source%3Ddropy.az%26utm_medium%3Dweb";
export const SUPPORT_URL = "/destek/";
export const LEGAL_URL = "https://legal.dropy.az/";
