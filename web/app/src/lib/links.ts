// Site paths (under the router's /app basename) and the outside links.
export const paths = {
  home: "/",
  search: (q?: string) => (q ? `/axtaris?q=${encodeURIComponent(q)}` : "/axtaris"),
  category: (slug: string) => `/kateqoriya/${encodeURIComponent(slug)}`,
  deal: (id: string) => `/kampaniya/${encodeURIComponent(id)}`,
  store: (slug: string) => `/magaza/${encodeURIComponent(slug)}`,
  stores: "/magazalar",
  saved: "/yaddas",
  profile: "/profil",
} as const;

// /az/ in the App Store link is required (owner, 2026-12).
export const APP_STORE_URL = "https://apps.apple.com/az/app/id6819821532";
export const PLAY_URL = "https://play.google.com/store/apps/details?id=az.endirim.aqreqatoru";
export const SUPPORT_URL = "/destek/";
export const LEGAL_URL = "https://legal.dropy.az/";
