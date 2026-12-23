import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fitTitle } from "./generate.mjs";

// The owner's wording rules (audit A6-09): the name is "Dropy.az" everywhere,
// and people are addressed with "siz".
const root = new URL("../", import.meta.url);
const read = (f) => readFileSync(new URL(f, root), "utf8");
const FILES = ["seo/generate.mjs", "404.html", "a/index.html", "yukle/index.html", "destek/index.html", "s/index.html", "hesabat/index.html", "seo/home.mjs", "seo/facts.mjs", "haqqimizda/index.html", "web/haqqimizda/index.html", "web/destek/index.html", "web/app/index.html", "assets/go.js"].filter((f) => existsSync(new URL(f, root)));
const noComments = (s) => s.replace(/<!--(?! (?:seo|deals|stores):)[\s\S]*?-->/g, "").replace(/^\s*(?:\/\/|\/?\*).*$/gm, "");
const found = (re) =>
  FILES.flatMap((f) => [...noComments(read(f)).matchAll(re)].map((m) => `${f}: …${m.input.slice(Math.max(0, m.index - 30), m.index + 30).replace(/\s+/g, " ")}…`));

test("the name is always Dropy.az", () => {
  assert.deepEqual(found(/(?<![\p{L}.@/_-])Dropy(?!\.az)(?![\p{L}_])/gu), []);
});

test("people are addressed with siz", () => {
  assert.deepEqual(found(/(?<![\p{L}-])(?:bax|seç|izlə|yüklə|əlavə et|müqayisə et|dəvət et|tap|yönəl|bas|keç|vərəqlə|qazan|daxil ol|bildiriş al|sevdiyin|dostunu|dostun|səni|sənə|sənin|\p{L}+(?:acaq|əcək)s[aə]n)(?![\p{L}-])/giu), []);
});

test("a page title fits what Google shows, and keeps the price", () => {
  const same = "ERA endirimləri 40%-dək — 1 aksiya (Oktyabr 2026) | Dropy.az";
  assert.equal(fitTitle(same), same);
  assert.equal(fitTitle("KONTAKT elektronika endirimləri (Noyabr 2026) — 4 aktiv, 40%-dək | Dropy.az"), "KONTAKT elektronika endirimləri — 4 aktiv | Dropy.az");
  assert.equal(fitTitle("Araz Market kataloqu və endirim jurnalı 2026 — 593 məhsul, 2 dekabrdək | Dropy.az"), "Araz Market kataloqu və endirim jurnalı 2026 | Dropy.az");
  assert.equal(fitTitle("Samsung Galaxy A55 8/256 GB qara — 599 ₼ (-20%) | Kontakt Home endirim | Dropy.az"), "Samsung Galaxy A55 8/256 GB qara — 599 ₼ (-20%) | Dropy.az");
  const long = fitTitle("Bosch Serie 4 quraşdırılan elektrik soba şkafı HBA534EB0 qara rəngli — 1.299 ₼ (-35%) | Bosch | Dropy.az");
  assert.ok(long.length <= 60, `${long.length}: ${long}`);
  assert.match(long, /^Bosch Serie 4 .*… — 1\.299 ₼ \(-35%\) \| Dropy\.az$/);
});

// Audit A6-10: the help page named buttons the app does not have. The names as
// in the app: apps/mobile/src/lib/i18n/az.ts (dropy-aqreqator).
test("the help page uses the app's own button names", () => {
  for (const f of ["destek/index.html", "web/destek/index.html"]) {
    const html = read(f);
    for (const old of ["Bildiriş Ayarları", "Satıcı Ol", "Hesabı Sil"]) assert.ok(!html.includes(old), `${f}: ${old}`);
    for (const name of ["Bildiriş tənzimləmələri", "Mağaza yarat və elan yerləşdir", "Hesabı sil"]) assert.ok(html.includes(name), `${f}: ${name}`);
  }
});
