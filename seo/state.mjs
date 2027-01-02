// What the page generator remembers between runs (which deals and stores had a
// page, the last market catalogs, the last feed's size) lives on the site
// itself, so git does not grow by thousands of lines a day (audit 2026-12-22,
// A6-06); git keeps a weekly copy.
//
// It is one locked file, seo/state.bin: the site and this repository are
// public, and the plain files were a ready list of every deal and of the
// markets' prices (2026-12-23). The key is the repository secret STATE_KEY; the
// owner's laptop has it in the app repository's .env.
//
//   node seo/state.mjs load   before seo/generate.mjs: live file → seo/*.json
//   node seo/state.mjs save   after it: seo/*.json → seo/state.bin
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync, gzipSync } from "node:zlib";

export const STATE_FILES = ["campaigns.json", "stores.json", "store-cats.json", "jurnal.json", "jurnal-last.json", "last-run.json", "store-last.json", "fresh.json", "changed.json"];
const LOCKED = "state.bin";
const IV = 12;
const TAG = 16;

function keyFrom(secret) {
  if (!secret) throw new Error("STATE_KEY is not set");
  return createHash("sha256").update(secret).digest();
}

/** { file name: text } as one locked file (gzip, AES-256-GCM). */
export function seal(texts, secret) {
  const iv = randomBytes(IV);
  const cipher = createCipheriv("aes-256-gcm", keyFrom(secret), iv, { authTagLength: TAG });
  const body = Buffer.concat([cipher.update(gzipSync(JSON.stringify(texts))), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]);
}

/** The opposite of seal(); throws on a wrong key and on a file that is not whole. */
export function unseal(bytes, secret) {
  const key = keyFrom(secret);
  if (bytes.length <= IV + TAG) throw new Error("not a locked file");
  const decipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, IV), { authTagLength: TAG });
  decipher.setAuthTag(bytes.subarray(IV, IV + TAG));
  return JSON.parse(gunzipSync(Buffer.concat([decipher.update(bytes.subarray(IV + TAG)), decipher.final()])).toString("utf8"));
}

/** The live file opened, or null when the site has none. */
export async function readLive(secret, fetchImpl, pauseMs) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetchImpl(`https://dropy.az/seo/${LOCKED}?t=${Date.now()}`, { signal: AbortSignal.timeout(60_000) });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return unseal(Buffer.from(await res.arrayBuffer()), secret);
    } catch (e) {
      if (attempt === 3) throw new Error(`seo/${LOCKED}: ${e.message}`);
      await new Promise((r) => setTimeout(r, attempt * pauseMs));
    }
  }
}

/** Puts the live memory into `dir`; git's weekly copy when the site has none; all files or none. */
export async function loadState(dir, { secret, fetchImpl = fetch, pauseMs = 5000 } = {}) {
  let texts = await readLive(secret, fetchImpl, pauseMs);
  if (!texts) {
    const copy = join(dir, LOCKED);
    // Starting from nothing would drop every page of an ended deal.
    if (!existsSync(copy)) throw new Error(`no seo/${LOCKED} on the site or in git`);
    texts = unseal(readFileSync(copy), secret);
  }
  for (const f of STATE_FILES) if (texts[f] !== undefined) writeFileSync(join(dir, f), texts[f]);
}

/** Locks what the generator left in `dir` into the file that is published. */
export function saveState(dir, secret) {
  const texts = Object.fromEntries(STATE_FILES.map((f) => [f, readFileSync(join(dir, f), "utf8")]));
  writeFileSync(join(dir, LOCKED), seal(texts, secret));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const dir = dirname(fileURLToPath(import.meta.url));
  const secret = process.env.STATE_KEY;
  const jobs = { load: () => loadState(dir, { secret }), save: async () => saveState(dir, secret) };
  const job = jobs[process.argv[2]];
  Promise.resolve()
    .then(() => (job ? job() : Promise.reject(new Error("usage: node seo/state.mjs load|save"))))
    .catch((e) => {
      console.error(e.message);
      process.exit(1);
    });
}
