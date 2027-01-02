// Tells Bing, Yandex and the other IndexNow engines which pages changed (SEO
// audit 2026-12-23, issue 18; free, no sign-up; Google does not take part).
// Runs after the site is published: node seo/indexnow.mjs
// The key is public by design: the engines read it at https://dropy.az/<key>.txt.
import { fileURLToPath } from "node:url";
import { readLive } from "./state.mjs";

export const INDEXNOW_KEY = "df04c5fc11ce3e1239f061605cec298a";
export const INDEXNOW_MAX = 10_000;
const HOST = "dropy.az";

/** The pages people search for first; the deals after them, as many as fit. */
export function payload(paths) {
  const own = paths.filter((p) => !p.startsWith("/kampaniya/"));
  const deals = paths.filter((p) => p.startsWith("/kampaniya/"));
  return {
    host: HOST,
    key: INDEXNOW_KEY,
    keyLocation: `https://${HOST}/${INDEXNOW_KEY}.txt`,
    urlList: [...own, ...deals].slice(0, INDEXNOW_MAX).map((p) => `https://${HOST}${encodeURI(decodeURI(p))}`),
  };
}

export async function send(paths, fetchImpl = fetch) {
  if (!paths.length) return "nothing changed";
  const body = payload(paths);
  const res = await fetchImpl("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`IndexNow: HTTP ${res.status}`);
  return `${body.urlList.length} addresses sent (HTTP ${res.status})`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  readLive(process.env.STATE_KEY, fetch, 5000)
    .then((texts) => send(JSON.parse(texts?.["changed.json"] ?? "[]")))
    .then((said) => console.log(said))
    .catch((e) => {
      console.error(e.message);
      process.exit(1);
    });
}
