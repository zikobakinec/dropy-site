// Sends the built site to our own server: node seo/pack.mjs <folder>
//
// 33,000 small files go as 64 packs. A pack: "DZP1", the length of its index
// (uint32), the index as JSON { path: [offset, length, type, etag] }, then the
// files, text ones gzipped. All packs are sent first; one more request makes
// them the live site, so nobody ever sees half of a new one.
import { createHash, randomBytes } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const PACKS = 64;
const AT_ONCE = 6;
const PACKED_ALREADY = new Set(["png", "jpg", "jpeg", "webp", "woff2", "ico", "bin"]);
// Notes for GitHub Pages, not pages.
const NOT_PAGES = new Set(["CNAME", ".nojekyll"]);

/** The pack a path lies in. The server looks for it by the same rule. */
export function chunkOf(path, packs) {
  // A deal goes by the last eight letters of its address: they stay when its title changes.
  const key = /^\/kampaniya\/(?:.*-)?([0-9a-f]{8})\/?$/.exec(path)?.[1] ?? path;
  let h = 0x811c9dc5;
  for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
  return h % packs;
}

/** Every file of a folder with the address it is asked for by. */
export function* filesIn(dir) {
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || NOT_PAGES.has(entry.name)) continue;
    const file = join(entry.parentPath, entry.name);
    yield [file.slice(dir.length).replaceAll("\\", "/").replace(/\/index\.html$/, "/"), file];
  }
}

export function packSite(site, count = PACKS) {
  const parts = Array.from({ length: count }, () => ({ index: {}, bodies: [], size: 0 }));
  let files = 0;
  for (const [path, file] of site) {
    const type = path.endsWith("/") ? "html" : (/\.([a-z0-9]+)$/.exec(path)?.[1] ?? "");
    const raw = readFileSync(file);
    const body = PACKED_ALREADY.has(type) ? raw : gzipSync(raw, { level: 9 });
    const part = parts[chunkOf(path, count)];
    part.index[path] = [part.size, body.length, type, createHash("sha256").update(raw).digest("hex").slice(0, 16)];
    part.bodies.push(body);
    part.size += body.length;
    files++;
  }
  const packs = parts.map(({ index, bodies }) => {
    const head = Buffer.from(JSON.stringify(index));
    const length = Buffer.alloc(4);
    length.writeUInt32LE(head.length);
    return Buffer.concat([Buffer.from("DZP1"), length, head, ...bodies]);
  });
  return { packs, files };
}

export async function send({ packs, files }, { url, key, version, fetchImpl = fetch, pauseMs = 5000 }) {
  const ask = async (method, path, body, again) => {
    for (let left = 6; ; left--) {
      let said;
      try {
        const res = await fetchImpl(`${url}/_gate/pages/${path}`, { method, headers: { "x-dropy-key": key }, body, signal: AbortSignal.timeout(60_000) });
        said = `${res.status} ${await res.text()}`;
        if (res.ok) return;
        if (!again(res.status)) throw new Error(`${method} ${path}: ${said}`, { cause: "refused" });
      } catch (e) {
        if (e.cause === "refused") throw e;
        said ??= String(e);
      }
      if (left <= 1) throw new Error(`${method} ${path}: ${said}`);
      await new Promise((r) => setTimeout(r, pauseMs));
    }
  };
  const waiting = packs.map((pack, n) => ({ pack, n }));
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (let next; (next = waiting.shift()); ) await ask("PUT", `${version}/${next.n}`, next.pack, (s) => s >= 500 || s === 429);
    }),
  );
  // 409: the server does not see all packs yet.
  await ask("POST", version, JSON.stringify({ sizes: packs.map((p) => p.length), files }), (s) => s >= 500 || s === 429 || s === 409);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { PAGES_KEY: key, PAGES_URL: url = "https://dropy.az" } = process.env;
  if (!key) {
    console.log("PAGES_KEY is not set: nothing sent");
  } else {
    const site = packSite(filesIn(join(process.argv[2])));
    const version = `${Date.now().toString(36)}-${randomBytes(3).toString("hex")}`;
    await send(site, { url, key, version });
    const mb = site.packs.reduce((sum, p) => sum + p.length, 0) / 1e6;
    console.log(`${site.files} files in ${site.packs.length} packs, ${mb.toFixed(1)} MB: live as ${version}`);
  }
}
