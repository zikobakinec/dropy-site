// What the page generator remembers between runs (which deals and stores had a
// page, the last feed's size) lives on the site itself: seo/*.json is part of
// what is published. Reading it back from there means git no longer grows by
// thousands of pages a day (audit 2026-12-22, A6-06). git keeps a weekly copy.
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const STATE_FILES = ["campaigns.json", "stores.json", "store-cats.json", "jurnal.json", "jurnal-last.json", "last-run.json"];

async function readLive(file, fetchImpl, pauseMs) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetchImpl(`https://dropy.az/seo/${file}?t=${Date.now()}`, { signal: AbortSignal.timeout(60_000) });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      JSON.parse(text);
      return text;
    } catch (e) {
      if (attempt === 3) throw new Error(`seo/${file}: ${e.message}`);
      await new Promise((r) => setTimeout(r, attempt * pauseMs));
    }
  }
}

/** Replaces the files in `dir` with the live ones; all of them or none. */
export async function loadState(dir, fetchImpl = fetch, pauseMs = 5000) {
  const texts = await Promise.all(STATE_FILES.map((f) => readLive(f, fetchImpl, pauseMs)));
  STATE_FILES.forEach((f, i) => {
    if (texts[i] !== null) writeFileSync(join(dir, f), texts[i]);
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  loadState(dirname(fileURLToPath(import.meta.url))).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
