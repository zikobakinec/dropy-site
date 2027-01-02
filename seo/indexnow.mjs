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

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * The list of the run that made the site at `at`. For a short while after
 * publishing the edge still hands out the version before it: the first two runs
 * (2027-01-02) announced the older list.
 */
export async function changedOf(at, read, { tries = 12, waitMs = 20_000, sleep = pause } = {}) {
  for (let left = tries; ; left--) {
    const texts = await read();
    const live = JSON.parse(texts?.["last-run.json"] ?? "{}").at;
    if (!at || live === at) return JSON.parse(texts?.["changed.json"] ?? "[]");
    if (left <= 1) throw new Error(`the site still shows the run of ${live}, not ${at}`);
    await sleep(waitMs);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  changedOf(process.env.BUILT_AT, () => readLive(process.env.STATE_KEY, fetch, 5000))
    .then((paths) => send(paths))
    .then((said) => console.log(said))
    .catch((e) => {
      console.error(e.message);
      process.exit(1);
    });
}
