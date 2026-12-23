import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { gunzipSync } from "node:zlib";
import { chunkOf, filesIn, packSite, send } from "./pack.mjs";

const site = (files) => {
  const dir = mkdtempSync(join(tmpdir(), "site-"));
  for (const [f, body] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, f)), { recursive: true });
    writeFileSync(join(dir, f), body);
  }
  return filesIn(dir);
};
const open = (pack) => {
  assert.equal(pack.subarray(0, 4).toString(), "DZP1");
  const start = 8 + pack.readUInt32LE(4);
  const index = JSON.parse(pack.subarray(8, start).toString());
  return Object.fromEntries(Object.entries(index).map(([path, [at, length, type, etag]]) => [path, { type, etag, body: pack.subarray(start + at, start + at + length) }]));
};
const DEAL = "kampaniya/sokoladli-biskvit-1a2b3c4d/index.html";
const FILES = {
  "index.html": "<h1>Şokolad</h1>", "404.html": "yoxdur", [DEAL]: "biskvit", "assets/icon.png": Buffer.from([0x89, 0x50, 0]), "robots.txt": "User-agent: *",
  ".well-known/apple-app-site-association": "{}", CNAME: "dropy.az", ".nojekyll": "",
};

test("every file of the site is in the pack it will be looked for in", () => {
  const { packs, files } = packSite(site(FILES), 4);
  assert.equal(packs.length, 4);
  assert.equal(files, 6);
  const where = Object.fromEntries(packs.flatMap((p, n) => Object.entries(open(p)).map(([path, e]) => [path, { n, ...e }])));
  assert.deepEqual(Object.keys(where).sort(), ["/", "/.well-known/apple-app-site-association", "/404.html", "/assets/icon.png", "/kampaniya/sokoladli-biskvit-1a2b3c4d/", "/robots.txt"]);
  for (const [path, { n }] of Object.entries(where)) assert.equal(n, chunkOf(path, 4), path);
  assert.equal(gunzipSync(where["/"].body).toString(), "<h1>Şokolad</h1>");
  assert.deepEqual([where["/"].type, where["/404.html"].type, where["/assets/icon.png"].type], ["html", "html", "png"]);
  // Pictures are packed already.
  assert.deepEqual([...where["/assets/icon.png"].body], [0x89, 0x50, 0]);
});

test("a deal is found by its last eight letters, whatever its title is now", () => {
  assert.equal(chunkOf("/kampaniya/sokoladli-biskvit-1a2b3c4d/", 64), chunkOf("/kampaniya/basqa-ad-1a2b3c4d", 64));
  const spread = new Set(Array.from({ length: 500 }, (_, i) => chunkOf(`/kampaniya/x-${(i * 7919).toString(16).padStart(8, "0")}/`, 64)));
  assert.equal(spread.size, 64);
});

test("the same page gives the same mark, another page another one", () => {
  const mark = (text) => open(packSite(site({ "index.html": text }), 1).packs[0])["/"].etag;
  assert.equal(mark("a"), mark("a"));
  assert.notEqual(mark("a"), mark("b"));
});

const server = (answers = {}) => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    const path = new URL(url).pathname;
    calls.push(`${init.method} ${path}`);
    assert.equal(init.headers["x-dropy-key"], "key");
    const next = answers[`${init.method} ${path}`]?.shift();
    if (next instanceof Error) throw next;
    return new Response(next?.[1] ?? "ok", { status: next?.[0] ?? 200 });
  };
  return { calls, fetchImpl };
};
const to = (fetchImpl) => ({ url: "https://dropy.az", key: "key", version: "v1-a", fetchImpl, pauseMs: 0 });

test("all packs first, then the word that makes them live", async () => {
  const { calls, fetchImpl } = server();
  await send(packSite(site(FILES), 3), to(fetchImpl));
  assert.deepEqual([...calls.slice(0, 3)].sort(), ["PUT /_gate/pages/v1-a/0", "PUT /_gate/pages/v1-a/1", "PUT /_gate/pages/v1-a/2"]);
  assert.deepEqual(calls.slice(3), ["POST /_gate/pages/v1-a"]);
});

test("a hiccup is tried again, a refusal is not", async () => {
  const shaky = server({ "PUT /_gate/pages/v1-a/0": [new Error("net"), [502, "bad"]], "POST /_gate/pages/v1-a": [[409, "pack 0 is not there"]] });
  await send(packSite(site(FILES), 1), to(shaky.fetchImpl));
  assert.deepEqual(shaky.calls, [...Array(3).fill("PUT /_gate/pages/v1-a/0"), ...Array(2).fill("POST /_gate/pages/v1-a")]);

  const strict = server({ "POST /_gate/pages/v1-a": [[422, "6 files, the live site has 33000"]] });
  await assert.rejects(send(packSite(site(FILES), 1), to(strict.fetchImpl)), /422 6 files, the live site has 33000/);
  assert.equal(strict.calls.length, 2);
});

test("a pack that never arrives stops the whole thing", async () => {
  const dead = server({ "PUT /_gate/pages/v1-a/0": Array(20).fill([500, "no"]) });
  await assert.rejects(send(packSite(site(FILES), 1), to(dead.fetchImpl)), /500 no/);
  assert.equal(dead.calls.some((c) => c.startsWith("POST")), false);
});
