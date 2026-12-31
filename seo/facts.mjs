// What the store itself says about a deal beyond the feed's columns: its short
// facts, its photos and the day it was last seen in the store (SEO audit
// 2026-12-23, issues 4, 19, 21, 24). Read once per run from the public API.
import { azDay, badge, manat, pricesOf } from "./generate.mjs";

const PAGE = 500; // the most the API returns at once
const TITLE_MAX = 60;

/** The database, for our own programs: through api.dropy.az, which knows them by FEED_KEY; null without it (a local run). */
export const database = (env = process.env) => (env.FEED_KEY ? { url: "https://api.dropy.az/rest/v1", headers: { "x-dropy-key": env.FEED_KEY, "Content-Type": "application/json" } } : null);

/** Feed rows still live at `now`: the feed can still list deals that ended since it was built (the 31.12 evening run). */
export const liveCount = (rows, now = new Date()) => rows.filter((r) => !(Date.parse(r.end_date ?? "") <= now.getTime())).length;

/** id → { details, image_urls, last_verified_at, price, old_price, subcategory_id } of every live deal; null = a local run. */
export async function fetchFacts({ rows, now = new Date(), env = process.env, get = fetch }) {
  const db = database(env);
  if (!db) return null;
  const page = async (offset) => {
    const query = new URLSearchParams({ select: "id,details,image_urls,last_verified_at,price,old_price,subcategory_id", status: "eq.approved", is_market_item: "is.false", end_date: `gt.${now.toISOString()}`, order: "id", limit: String(PAGE), offset: String(offset) });
    const res = await get(`${db.url}/campaigns?${query}`, { headers: db.headers });
    if (!res.ok) throw new Error(`deal facts: HTTP ${res.status}`);
    return res.json();
  };
  const facts = new Map();
  const add = (list) => list.forEach(({ id, ...f }) => facts.set(id, f));
  // Four at a time; one page more than the feed's count, for deals added since.
  const offsets = Array.from({ length: Math.ceil(rows / PAGE) + 1 }, (_, i) => i * PAGE);
  for (let i = 0; i < offsets.length; i += 4) (await Promise.all(offsets.slice(i, i + 4).map(page))).forEach(add);
  // Deals end and appear between the two reads, a few at most.
  if (facts.size < rows * 0.95) throw new Error(`deal facts: ${facts.size} of ${rows} read`);
  return facts;
}

/**
 * Ids of the deals their store's last check did not find: every store is read
 * once a day, so not seen for 26 hours = gone (or never checked). When most
 * deals look unseen the check itself did not run: one more day is allowed.
 */
export function unseenIds(rows, now, hours = 26) {
  const since = now.getTime() - hours * 3600_000;
  const ids = new Set(rows.filter((r) => !(Date.parse(r.last_verified_at ?? "") >= since)).map((r) => r.id));
  return ids.size > rows.length / 2 && hours < 50 ? unseenIds(rows, now, 50) : ids;
}

const SKIP_KEY = /qiym|kredit|endirim|çatdır|əlaqə|telefon nömr|sayt|link|qeyd|diqqət|təsvir|ünvan/i;
const SKIP_VALUE = /₼|\bAZN\b|https?:|www\.|\+994|^(?:təsvir|xüsusiyyət)/i;

function facts(details) {
  const found = new Map();
  for (const line of String(details ?? "").split(/\n|;\s+/)) {
    const m = line.trim().replace(/^[•·*–-]\s*/, "").match(/^(\p{L}[^:]{1,44}?)\s*:\s+(\S.*)$/u);
    if (!m) continue;
    const [name, value] = [m[1], m[2].trim()];
    // Long values and full sentences are the store's sales text, not a fact.
    if (value.length > 80 || /[.!?]\s+\p{Lu}/u.test(value) || name.split(/\s+/).length > 5 || SKIP_KEY.test(name) || SKIP_VALUE.test(value)) continue;
    const key = name.toLocaleLowerCase("az");
    if (!found.has(key)) found.set(key, [name, value]);
  }
  return [...found.values()];
}

/** [name, value] pairs for the table on the product page; fewer than two are not a table. */
export function specRows(details, max = 14) {
  const rows = facts(details);
  return rows.length < 2 ? [] : rows.slice(0, max);
}

const isBrand = (name) => /^(?:brend|brand|marka)$/i.test(name);

/** The brand, only when the store wrote it. */
export function brandOf(details) {
  return facts(details).find(([name, value]) => isBrand(name) && value.length <= 40)?.[1];
}

/** "22 dekabrda". */
export function checkedOn(iso) {
  if (!iso) return "";
  const day = azDay(iso);
  return `${day}${day.endsWith("aprel") ? "də" : "da"}`;
}

const UNIT = /^\d+(?:[.,x×]\d+)*(?:gb|tb|ml|sm|cm|mm|kg|kq|lt?|w|v|hz|mah|qr|q|gr?|bar|btu|mp|rpm|əd|ədəd|düym|n)?$/i;
const isCode = (word) => /\d/.test(word) && /\p{L}/u.test(word) && !UNIT.test(word) && word.replace(/[^\p{L}\d]/gu, "").length >= 5;

/** A name cut to `room` characters on a whole word, with its model code kept (or its last words, `keepEnd`). */
export function shortName(name, room, keepEnd = false) {
  if (name.length <= room) return name;
  const words = name.split(/\s+/);
  let end = "";
  for (const w of keepEnd ? [...words].reverse() : []) {
    if (`${w} ${end}`.trim().length > room * 0.45) break;
    end = `${w} ${end}`.trim();
  }
  const code = end || (words.filter(isCode).map((w) => w.replace(/^[(,.;]+|[),.;]+$/g, "")).filter((w) => w.length <= room / 2).pop() ?? "");
  const cut = (n) => {
    let out = "";
    for (const w of words) {
      if (`${out} ${w}`.trim().length > n) break;
      out = `${out} ${w}`.trim();
    }
    return (out || name.slice(0, n)).replace(/[\s,.;:(–—-]+$/, "");
  };
  const head = cut(room - 1);
  return !code || head.includes(code) ? `${head}…` : `${cut(room - code.length - 2)}… ${code}`;
}

/** "Televizor LG OLED65C5RLA — 4 169,99 ₼, Elit Optimal": the store goes first when it does not fit, then the middle of the name. */
export function dealTitle(c, keepEnd = false) {
  const store = c.stores.name;
  const title = c.title.replace(/\s+/g, " ").trim();
  const name = title.startsWith(`${store} — `) ? title.slice(store.length + 3) : title;
  const prices = pricesOf(c);
  const off = badge(c);
  const said = !prices && name.includes(off.replace(/^-/, ""));
  const tail = said ? "" : ` — ${prices ? manat(prices.newPrice) : off}`;
  const full = `${name}${tail}, ${store}`;
  return full.length <= TITLE_MAX ? full : `${shortName(name, TITLE_MAX - tail.length, keepEnd)}${tail}`;
}

/** id → title; names that differ only in what was cut off keep their last words instead. */
export function dealTitles(deals) {
  const times = new Map();
  for (const c of deals) times.set(dealTitle(c), (times.get(dealTitle(c)) ?? 0) + 1);
  return new Map(deals.map((c) => [c.id, dealTitle(c, times.get(dealTitle(c)) > 1)]));
}

/**
 * Colours and sizes a store sells under one name at one price: id → the main
 * one (the oldest), whose page the others name as canonical.
 */
export function mainVariants(deals) {
  const groups = new Map();
  for (const c of deals) {
    const key = [c.stores.slug, c.title.replace(/\s+/g, " ").trim().toLocaleLowerCase("az"), pricesOf(c)?.newPrice ?? c.id].join("|");
    groups.set(key, [...(groups.get(key) ?? []), c]);
  }
  const main = new Map();
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const [first, ...rest] = [...list].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)) || a.id.localeCompare(b.id));
    for (const c of rest) main.set(c.id, first);
  }
  return main;
}
