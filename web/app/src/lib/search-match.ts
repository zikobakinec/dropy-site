// Copied from dropy-aqreqator apps/mobile/src/lib/search-match.ts so the site lists, sorts and
// searches exactly like the app. Keep the two in step when one changes.

// Real, observed gaps (user report, 2026-09-11): searching "kosmetika" or
// "ətir" found nothing even though those are real subcategory names, because
// the old search only ever matched a campaign's own title — a specific
// product name ("Sheglam-Love Dive Primer") almost never contains the
// generic category word. And "tv" found nothing against a campaign titled
// "Televizor..." since one is plainly not a substring of the other. Not
// exhaustive — extend as new real gaps are found, same approach as
// classify-subcategory.ts's keyword map. Consumed by
// use-search-campaigns.ts, which expands a query into every term in its
// matched group before calling the search_campaigns RPC (migration 0047)
// so all of them compete for ranking server-side.
const SYNONYM_GROUPS: string[][] = [
  ["pomada", "dodaq boyası", "dodaq boyasi", "lipstick"],
  ["ətir", "etir", "parfüm", "parfum", "parfümeriya", "parfumeriya", "perfume"],
  ["telefon", "smartfon", "smartphone"],
  ["noutbuk", "notbuk", "laptop"],
  ["şampun", "sampun", "shampoo"],
];

// One-way expansions: a short form that is also used for unrelated things.
// "tv" should still find "Televizor…" titles, but "televizor" must not
// expand to "tv" — that pulled TV wall sockets ("TOMAS 2 - Lİ TV QIZILI")
// in level with real televisions (user report, 2026-10-15).
const ONE_WAY_SYNONYMS: Record<string, string[]> = {
  tv: ["tv", "televizor"],
};

export function synonymsFor(term: string): string[] {
  const oneWay = ONE_WAY_SYNONYMS[term];
  if (oneWay) return oneWay;
  const group = SYNONYM_GROUPS.find((g) => g.includes(term));
  return group ?? [term];
}

/**
 * Collapses Azerbaijani/Turkish dotted İ, ASCII I, and dotless ı into a
 * single plain "i" before lowercasing the rest. Real scraped titles mix
 * two incompatible conventions for this letter — a properly-accented
 * "ÇİLÇIRAQ" and a crude ASCII transliteration like "PIVE" for "pivə" —
 * and a plain toLowerCase()/toLocaleLowerCase("az") only ever gets one of
 * them right. This must produce the exact same normalization as the
 * Postgres side (migration 0047's campaigns_refresh_search_text trigger,
 * `lower(translate(text, 'İIı', 'iii'))`) — both sides need to agree on
 * one canonical form for a query typed with either convention to match
 * stored text written with the other.
 */
export function normalizeAzText(s: string): string {
  return s.replace(/[İIı]/g, "i").toLowerCase();
}

const FOLDED: Record<string, string> = { ə: "e", ö: "o", ü: "u", ç: "c", ş: "s", ğ: "g" };

/**
 * One spelling for a typed text and a title (2026-12-22): "iphone17pro" =
 * "iPhone 17 Pro", "s 25" = "S25", "256 GB" = "256gb", "S25+" = "s25 plus",
 * "planset" = "Planşet". The server's offer_words() (migration 0190) does the
 * same; both must agree.
 */
export function foldWords(s: string): string {
  return normalizeAzText(s)
    .replace(/\u0307/g, "") // the loose dot a lower-cased "İ" leaves behind
    .replace(/[əöüçşğ]/g, (c) => FOLDED[c]!)
    .replace(/([a-z0-9])\+(?![0-9])/g, "$1 plus ")
    .replace(/[^a-z0-9а-яё]+/g, " ")
    .replace(/([0-9]) ?(?:gb|mm|inch|duym)(?![a-z0-9а-яё])/g, "$1 ")
    .replace(/([0-9]) tb(?![a-z0-9а-яё])/g, "$1tb")
    .replace(/([a-z]{3,})([0-9])/g, "$1 $2")
    .replace(/([0-9])([a-z]{3,})/g, "$1 $2")
    .replace(/([0-9])fe(?![a-z0-9а-яё])/g, "$1 fe")
    .replace(/(^| )([asmxg]) ([0-9]{1,3}[a-z]{0,2})(?![a-z0-9а-яё])/g, "$1$2$3")
    .replace(/(^| )promax(?![a-z0-9а-яё])/g, "$1pro max")
    .replace(/ +/g, " ")
    .trim();
}

function words(s: string): string[] {
  return normalizeAzText(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

/** A short list's own search box: "idman" finds "İdman və istirahət", "sexsi" finds "Şəxsi qulluq". */
export function nameHas(name: string, query: string): boolean {
  return foldWords(name).includes(foldWords(query));
}

/** Letters and digits only, as single-space-separated words. */
function wordLine(s: string): string {
  return words(s).join(" ");
}

export const STORE_MATCH_MIN_LETTERS = 3;

/**
 * Stores whose name is being typed (2026-11-21, user: a store was only found
 * once its whole name was typed, while product titles match from 3 letters).
 * From 3 letters, a store matches when a word of its name starts with the
 * query ("brav" → "Bravo Market", "mar" → "Bravo Market") or its name without
 * spaces and marks does ("afan" → "A'Fandy"). Names that start with the query
 * come first; otherwise the given order is kept.
 */
export function matchStoresByName<T extends { name: string }>(stores: T[], query: string, limit = 10): T[] {
  const q = wordLine(query);
  if (q.replace(/ /g, "").length < STORE_MATCH_MIN_LETTERS) return [];
  const qCompact = q.replace(/ /g, "");
  const starts: T[] = [];
  const inside: T[] = [];
  for (const store of stores) {
    const name = wordLine(store.name);
    const compact = name.replace(/ /g, "");
    if (name.startsWith(q) || compact.startsWith(qCompact)) starts.push(store);
    else if ((" " + name).includes(" " + q)) inside.push(store);
  }
  return [...starts, ...inside].slice(0, limit);
}
