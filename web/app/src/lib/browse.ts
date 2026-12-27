// Copied from dropy-aqreqator apps/mobile/src/lib/browse.ts so the site lists, filters and
// sorts exactly like the app. Keep the two in step when one changes. The site's own part,
// the choices kept in the address, is at the end.
import { mapMarketItem, type MarketItem, type MarketItemRow } from "../data/market";
import { discountPercent, isExpired, mapCampaignRow, type Campaign, type CampaignRow } from "./campaign";
import { matchesQuery } from "./category-browse";
import { rankForBrowse } from "./search-ranking";
import { filterByPrice, hasPriceRange, parsePriceInput, sortByNewest, sortByPrice, type PriceRange } from "./search-sort";

// The one list behind the search, the categories and the market shelves
// (2026-12-27, migration 0213): words, filters and an order go to the server,
// a page of cards and the filters' own values with their counts come back.

export type BrowseSort = "best" | "discount" | "price_asc" | "price_desc" | "new" | "ending";
export const BROWSE_SORTS: BrowseSort[] = ["best", "discount", "price_asc", "price_desc", "new", "ending"];

/** Groups whose values are plain names, in the order they narrow each other. */
export type ListKey = "cat" | "sub" | "type" | "brand" | "store";
export const LIST_KEYS: ListKey[] = ["cat", "sub", "type", "brand", "store"];

export type Filters = Record<ListKey, string[]> & {
  /** Features: {"reng": ["qara"], "yaddas": ["256"]}. */
  attrs: Record<string, string[]>;
  price: PriceRange;
  /** At least this many percent off; 0 = any. */
  pct: number;
  /** Added in the last so many days; 0 = any. */
  days: number;
  /** Only what is the cheapest among the shops that sell it. */
  cheapest: boolean;
  /** Only what got cheaper in the last week. */
  drop: boolean;
};

export const NO_FILTERS: Filters = { cat: [], sub: [], type: [], brand: [], store: [], attrs: {}, price: {}, pct: 0, days: 0, cheapest: false, drop: false };

const flip = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/** Adds or takes off one value. What stood below another shelf goes with it: phones' types mean nothing among fridges. */
export function toggleValue(f: Filters, key: ListKey, value: string): Filters {
  const next = { ...f, [key]: flip(f[key], value) };
  if (key === "cat") return { ...next, sub: [], type: [], attrs: {} };
  if (key === "sub") return { ...next, type: [], attrs: {} };
  return next;
}

export function toggleAttr(f: Filters, key: string, value: string): Filters {
  const { [key]: old = [], ...rest } = f.attrs;
  const values = flip(old, value);
  return { ...f, attrs: values.length > 0 ? { ...rest, [key]: values } : rest };
}

/** A group of the filter page: a named list, one feature ("attr:reng"), or one of the single choices. */
export type Group = ListKey | "price" | "pct" | "days" | Switch | `attr:${string}`;
/** Groups that are only on or off. */
export type Switch = "cheapest" | "drop";
const single = (g: Group): g is "price" | "pct" | "days" | Switch => g === "price" || g === "pct" || g === "days" || g === "cheapest" || g === "drop";
const attrOf = (g: Group) => (g.startsWith("attr:") ? g.slice(5) : null);

export function groupValues(f: Filters, group: Group): string[] {
  const attr = attrOf(group);
  if (attr) return f.attrs[attr] ?? [];
  return single(group) ? [] : f[group as ListKey];
}

export function toggleIn(f: Filters, group: Group, value: string): Filters {
  const attr = attrOf(group);
  return attr ? toggleAttr(f, attr, value) : toggleValue(f, group as ListKey, value);
}

export function clearGroup(f: Filters, group: Group): Filters {
  const attr = attrOf(group);
  if (attr) return { ...f, attrs: Object.fromEntries(Object.entries(f.attrs).filter(([k]) => k !== attr)) };
  if (group === "cat") return { ...f, cat: [], sub: [], type: [], attrs: {} };
  if (group === "sub") return { ...f, sub: [], type: [], attrs: {} };
  return { ...f, [group]: NO_FILTERS[group as Exclude<Group, `attr:${string}`>] };
}

/** One applied filter, as the chip that takes it off. */
export type Applied = { group: Group; value?: string };

export function applied(f: Filters): Applied[] {
  return [
    ...LIST_KEYS.flatMap((group) => f[group].map((value): Applied => ({ group, value }))),
    ...Object.entries(f.attrs).flatMap(([k, values]) => values.map((value): Applied => ({ group: `attr:${k}`, value }))),
    ...(hasPriceRange(f.price) ? [{ group: "price" } as const] : []),
    ...(f.pct > 0 ? [{ group: "pct" } as const] : []),
    ...(f.days > 0 ? [{ group: "days" } as const] : []),
    ...(f.cheapest ? [{ group: "cheapest" } as const] : []),
    ...(f.drop ? [{ group: "drop" } as const] : []),
  ];
}

export function removeApplied(f: Filters, a: Applied): Filters {
  return a.value === undefined ? clearGroup(f, a.group) : toggleIn(f, a.group, a.value);
}

/** What the server is asked: only what is chosen, always in the same order, so that equal choices are one saved answer. */
export function toRpc(f: Filters): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of LIST_KEYS) if (f[key].length > 0) out[key] = [...f[key]].sort();
  const attrs = Object.entries(f.attrs).filter(([, v]) => v.length > 0).sort(([a], [b]) => (a < b ? -1 : 1));
  if (attrs.length > 0) out.attrs = Object.fromEntries(attrs.map(([k, v]) => [k, [...v].sort()]));
  if (hasPriceRange(f.price)) out.price = [f.price.min ?? null, f.price.max ?? null];
  if (f.pct > 0) out.pct = f.pct;
  if (f.days > 0) out.days = f.days;
  if (f.cheapest) out.cheapest = true;
  if (f.drop) out.drop = true;
  return out;
}

export type Value = { v: string; n: number; /** The server's name for it. */ l?: string; /** A type's subcategory. */ s?: string };
export type Facets = {
  cat: Value[];
  sub: Value[];
  type: Value[];
  brand: Value[];
  store: Value[];
  attrs: { k: string; o: Value[] }[];
  price: { min: number | null; max: number | null; n: number }[] | null;
  pct: { v: number; n: number }[];
  days: { v: number; n: number }[];
  cheapest: number;
  drop: number;
};
const NO_FACETS: Facets = { cat: [], sub: [], type: [], brand: [], store: [], attrs: [], price: null, pct: [], days: [], cheapest: 0, drop: 0 };

export function facetValues(facets: Facets, group: Group): Value[] {
  const attr = attrOf(group);
  if (attr) return facets.attrs.find((a) => a.k === attr)?.o ?? [];
  return single(group) ? [] : facets[group as ListKey];
}

/**
 * Most of what the words found are mobile phones: those have a comparison of
 * their own, by model, and are not in the list of products several stores sell.
 * "telefon" would open that list on the home phones.
 */
export const mostlyPhones = (facets: Facets | null, total: number) => (facets?.sub.find((x) => x.v === "elektronika-telefon")?.n ?? 0) > total / 2;

/** The kinds offered over a search: not those of a card or two among hundreds, the filters have them. */
export function offeredKinds(f: Filters, facets: Facets | null): Value[] {
  const all = (facets?.type ?? []).filter((x) => x.n > 0);
  const top = Math.max(...all.map((x) => x.n), 0);
  return all.filter((x) => x.l && !f.type.includes(x.v) && x.n >= 0.03 * top).slice(0, 10);
}

/** A filter one tap away, over the list: what most people look for in a list of deals. */
export type Quick = { group: Switch | "pct" | "days"; n: number; filters: Filters };
const QUICK_PCT = 50;
const QUICK_DAYS = 3;

/** Those that would leave some of the cards, but not all of them. */
export function quickFilters(f: Filters, facets: Facets | null, total: number): Quick[] {
  if (!facets) return [];
  const of = (list: { v: number; n: number }[], v: number) => list.find((x) => x.v === v)?.n ?? 0;
  const all: Quick[] = [
    { group: "drop", n: f.drop ? 0 : facets.drop, filters: { ...f, drop: true } },
    { group: "cheapest", n: f.cheapest ? 0 : facets.cheapest, filters: { ...f, cheapest: true } },
    { group: "pct", n: f.pct > 0 ? 0 : of(facets.pct, QUICK_PCT), filters: { ...f, pct: QUICK_PCT } },
    { group: "days", n: f.days > 0 ? 0 : of(facets.days, QUICK_DAYS), filters: { ...f, days: QUICK_DAYS } },
  ];
  return all.filter((q) => q.n > 0 && q.n < total);
}

/** A row of the browse RPC: the feed's columns, and a market product's own. */
export type BrowseRow = CampaignRow & {
  type: string | null;
  brand: string | null;
  tier: number;
  market?: Pick<MarketItemRow, "store_id" | "subcategory_slug" | "catalog_page" | "conditions">;
};
export type BrowseAnswer = { total: number; corrected: string | null; near: boolean; items: BrowseRow[]; facets?: Partial<Facets> };

/** One card: a deal, or a market's product (never in the feed) with its store. */
export type BrowseItem = { id: string } & ({ deal: Campaign; market?: undefined } | { market: MarketItem; store?: { name: string; logoUrl?: string }; deal?: undefined });
export type BrowsePage = { total: number; corrected: string | null; near: boolean; items: BrowseItem[]; facets: Facets | null };

/** The server's answer as the list shows it. */
export function readAnswer(answer: BrowseAnswer): BrowsePage {
  return {
    total: answer.total,
    corrected: answer.corrected || null,
    near: answer.near === true,
    items: answer.items.map((row): BrowseItem => {
      if (!row.market) return { id: row.id, deal: mapCampaignRow(row) };
      const market = mapMarketItem({ ...(row as unknown as MarketItemRow), ...row.market });
      return { id: row.id, market, store: row.stores ? { name: row.stores.name, logoUrl: row.stores.logo_url ?? undefined } : undefined };
    }),
    // Nothing found comes with no values at all.
    facets: answer.facets ? { ...NO_FACETS, ...answer.facets } : null,
  };
}

function counted(cards: Campaign[], key: (c: Campaign) => string | undefined): Value[] {
  const n = new Map<string, number>();
  for (const c of cards) {
    const v = key(c);
    if (v) n.set(v, (n.get(v) ?? 0) + 1);
  }
  return [...n].map(([v, count]) => ({ v, n: count })).sort((a, b) => b.n - a.n || (a.v < b.v ? -1 : 1));
}

const DAY = 86_400_000;

/**
 * The same page from the feed, for when the server's list cannot be reached:
 * without types, brands and features, which only the server knows.
 */
export function localPage(deals: Campaign[], ask: { query: string; filters: Filters; sort: BrowseSort }, now: number = Date.now()): BrowsePage {
  const f = ask.filters;
  const q = ask.query.trim();
  const live = deals.filter((c) => !isExpired(c, now) && (!q || matchesQuery(c.title, q)));
  const tests: Partial<Record<Group, (c: Campaign) => boolean>> = {
    ...(f.cat.length > 0 && { cat: (c: Campaign) => f.cat.includes(c.category) }),
    ...(f.sub.length > 0 && { sub: (c: Campaign) => f.sub.includes(c.subcategorySlug ?? "") }),
    ...(f.store.length > 0 && { store: (c: Campaign) => f.store.includes(c.storeSlug) }),
    ...(f.pct > 0 && { pct: (c: Campaign) => discountPercent(c) >= f.pct }),
    ...(f.days > 0 && { days: (c: Campaign) => now - Date.parse(c.createdAt ?? c.startsAt) <= f.days * DAY }),
  };
  const priced = filterByPrice(live, f.price);
  /** Cards that pass everything but the given groups. */
  const without = (...skip: Group[]) => (skip.includes("price") ? live : priced).filter((c) => Object.entries(tests).every(([g, ok]) => skip.includes(g as Group) || ok!(c)));
  let hits = without();
  if (ask.sort === "price_asc" || ask.sort === "price_desc") hits = sortByPrice(hits, ask.sort === "price_asc" ? "asc" : "desc");
  else if (ask.sort === "discount") hits = [...hits].sort((a, b) => discountPercent(b) - discountPercent(a));
  else if (ask.sort === "new") hits = sortByNewest(hits);
  else if (ask.sort === "ending") hits = [...hits].sort((a, b) => Number(!!a.endDateEstimated) - Number(!!b.endDateEstimated) || Date.parse(a.endsAt) - Date.parse(b.endsAt));
  else hits = rankForBrowse(hits, now);
  return {
    total: hits.length,
    corrected: null,
    near: false,
    items: hits.map((deal) => ({ id: deal.id, deal })),
    facets: {
      ...NO_FACETS,
      cat: counted(without("cat", "sub"), (c) => c.category),
      sub: counted(without("sub"), (c) => c.subcategorySlug),
      store: counted(without("store"), (c) => c.storeSlug),
      pct: [10, 20, 30, 40, 50, 70].map((v) => ({ v, n: without("pct").filter((c) => discountPercent(c) >= v).length })).filter((x) => x.n > 0),
    },
  };
}

// --- The tree of shelves, and what is offered while someone types ---

export type Shelf = { v: string; n: number; img: string | null; types: { v: string; l: string; n: number; img: string | null }[] };
export type Section = { v: string; n: number; img: string | null };

/** "Samsung Televizorlar"; a name that says the brand itself ("Apple Watch") stays as it is. */
export function hintLabel(h: Hint, own: string): string {
  const lower = (s: string) => s.toLocaleLowerCase("az");
  return h.brand && h.t !== "brand" && !lower(own).startsWith(lower(h.brand)) ? `${h.brand} ${own}` : own;
}

/** The tree from the feed: subcategories only, the kinds are the server's to know. */
export function localTree(deals: Campaign[], cat: string, now: number = Date.now()): Shelf[] {
  const mine = deals.filter((c) => c.category === cat && !isExpired(c, now));
  return counted(mine, (c) => c.subcategorySlug).map(({ v, n }) => ({ v, n, img: mine.find((c) => c.subcategorySlug === v && c.imageUrl)?.imageUrl ?? null, types: [] }));
}

export type Hint = { t: "type" | "sub" | "cat" | "brand" | "store"; v: string; l?: string; sub?: string; cat?: string; brand?: string; logo?: string };
export type HintItem = { id: string; title: string; price: number | null; old_price: number | null; market: boolean; store: string; slug?: string; image_url: string | null };
export type Suggestion = { hints: Hint[]; items: HintItem[] };

/** The start of each word that was typed, and the rest that is offered: the rest is what is shown bold. */
export function splitTyped(label: string, typed: string): { text: string; typed: boolean }[] {
  const at = label.toLocaleLowerCase("az").indexOf(typed.trim().toLocaleLowerCase("az"));
  const n = typed.trim().length;
  if (n === 0 || at < 0) return [{ text: label, typed: false }];
  return [
    { text: label.slice(0, at), typed: false },
    { text: label.slice(at, at + n), typed: true },
    { text: label.slice(at + n), typed: false },
  ].filter((p) => p.text !== "");
}

/** A catch-all shelf ("Digər", "Mağaza kampaniyaları") says little: it stands last. */
export const lastShelf = (slug: string) => slug.endsWith("-diger") || slug.endsWith("-kampaniyalar");
export function shelfOrder<T extends { v: string }>(shelves: T[]): T[] {
  return [...shelves.filter((s) => !lastShelf(s.v)), ...shelves.filter((s) => lastShelf(s.v))];
}

// --- The address: a filtered page can be bookmarked, shared and gone back to ---

const URL_LIST: Record<ListKey, string> = { cat: "kat", sub: "alt", type: "nov", brand: "brend", store: "magaza" };
/** A feature's key in the address: "x-reng=qara,ag". */
const ATTR = "x-";
/** The names of before 2026-12-27, which shared links carry. */
const URL_SORT: Record<string, BrowseSort> = { relevant: "best", discount: "discount", priceAsc: "price_asc", priceDesc: "price_desc", new: "new", ending: "ending" };
const SORT_URL = Object.fromEntries(Object.entries(URL_SORT).map(([url, sort]) => [sort, url])) as Record<BrowseSort, string>;

const list = (v: string | null) => (v ? [...new Set(v.split(",").map((s) => s.trim()).filter(Boolean))].slice(0, 40) : []);
const whole = (v: string | null, max: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? Math.min(n, max) : 0;
};

export function readUrl(params: URLSearchParams): { filters: Filters; sort: BrowseSort | null } {
  const attrs: Record<string, string[]> = {};
  for (const [key, value] of params) if (key.startsWith(ATTR) && list(value).length > 0) attrs[key.slice(ATTR.length)] = list(value);
  const sort = params.get("sort");
  return {
    filters: {
      cat: list(params.get(URL_LIST.cat)),
      // "bolme" and "market" were the market page's own names.
      sub: list(params.get(URL_LIST.sub) ?? params.get("bolme")),
      type: list(params.get(URL_LIST.type)),
      brand: list(params.get(URL_LIST.brand)),
      store: list(params.get(URL_LIST.store) ?? params.get("market")),
      attrs,
      price: { min: parsePriceInput(params.get("min") ?? ""), max: parsePriceInput(params.get("max") ?? "") },
      pct: whole(params.get("endirim"), 99),
      days: whole(params.get("gun"), 30),
      cheapest: params.get("ucuz") === "1",
      drop: params.get("dusen") === "1",
    },
    // "Yalnız bitmək üzrə olanlar" was a filter: what ends first now stands first.
    sort: (sort && URL_SORT[sort]) || (params.get("bitir") === "1" ? "ending" : params.get("msort") === "price" ? "price_asc" : null),
  };
}

/** The address with these choices; the other keys (q) stay, empty ones go. */
export function writeUrl(params: URLSearchParams, f: Filters, sort: BrowseSort | null): URLSearchParams {
  const out = new URLSearchParams(params);
  for (const key of [...out.keys()]) if (key.startsWith(ATTR)) out.delete(key);
  for (const old of ["bolme", "market", "msort", "seher", "bitir", "sehife"]) out.delete(old);
  const set = (key: string, value: string | number | null | undefined) => (value ? out.set(key, String(value)) : out.delete(key));
  for (const key of LIST_KEYS) set(URL_LIST[key], f[key].join(","));
  for (const [key, values] of Object.entries(f.attrs)) set(ATTR + key, values.join(","));
  out.delete("min");
  out.delete("max");
  if (f.price.min != null) out.set("min", String(f.price.min));
  if (f.price.max != null) out.set("max", String(f.price.max));
  set("endirim", f.pct);
  set("gun", f.days);
  set("ucuz", f.cheapest ? 1 : null);
  set("dusen", f.drop ? 1 : null);
  set("sort", sort && SORT_URL[sort]);
  return out;
}

/** The query string that opens a shelf: "?alt=telefonlar&nov=iphone", or nothing. */
export function shelfQuery(p: { sub?: string | null; type?: string | null; brand?: string | null }): string {
  const q = new URLSearchParams();
  if (p.sub) q.set(URL_LIST.sub, p.sub);
  if (p.type) q.set(URL_LIST.type, p.type);
  if (p.brand) q.set(URL_LIST.brand, p.brand);
  return q.size > 0 ? `?${q}` : "";
}
