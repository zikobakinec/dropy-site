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

// Words that, right after the searched word, mean the product only *contains*
// it: "Düyü ekstraktlı təmizləyici", "Maru-derm Düyü seriyası" are cosmetics,
// not rice (user screenshot, 2026-11-18). Normalized (see normalizeAzText).
const MODIFIER_WORDS = new Set([
  "ekstrakt", "ekstrakti", "ekstraktli", "ekstraktlı",
  "seriya", "seriyasi", "seriyali",
  "etirli", "ətirli", "dadli", "dadlı", "qoxulu",
  "terkibli", "tərkibli", "esasli", "əsaslı",
].map((w) => normalizeAzText(w)));

function words(s: string): string[] {
  return normalizeAzText(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

/**
 * True when a one-word search appears in the title only as an ingredient or
 * scent ("düyü ekstraktlı", "çiyələk ətirli"), never as the product itself.
 * Multi-word searches are left alone.
 */
export function isModifierOnlyMatch(title: string, query: string): boolean {
  const q = words(query);
  if (q.length !== 1) return false;
  const term = q[0]!;
  const w = words(title);
  let seen = false;
  for (let i = 0; i < w.length; i++) {
    if (!w[i]!.startsWith(term)) continue;
    seen = true;
    const next = w[i + 1];
    if (!next || !MODIFIER_WORDS.has(next)) return false;
  }
  return seen;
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
