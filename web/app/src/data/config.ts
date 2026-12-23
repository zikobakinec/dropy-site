const env = import.meta.env;

// Public values only: the anon key is meant for browsers and is limited by RLS.
// Set at build time (.env.local / CI), never committed: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY.
export const SUPABASE_URL = (env.VITE_SUPABASE_URL ?? "").replace(/\/$/, "");
export const SUPABASE_ANON_KEY = env.VITE_SUPABASE_ANON_KEY ?? "";

// The database answers the site only through our own gate (services/feed-cache in
// dropy-aqreqator). In `npm run dev:app` the Vite proxy stands in for dropy.az.
export const GATE_URL = env.DEV ? "" : "https://api.dropy.az";

// The Cloudflare edge copy of the feed (services/feed-cache in dropy-aqreqator).
// In `npm run dev:app` it goes through the Vite proxy (/__feed) until the
// worker sends CORS headers (PR #506).
export const FEED_URL = env.VITE_FEED_URL || (env.DEV ? "/__feed" : "https://api.dropy.az/feed");

export const USE_FIXTURES = env.VITE_DATA === "fixtures";
