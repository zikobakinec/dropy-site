// Copied from dropy-aqreqator apps/mobile/src/lib/category-browse.ts so the site lists, sorts and
// searches exactly like the app. Keep the two in step when one changes.

// Finding a title by what is typed, on the device itself.

import { foldWords, normalizeAzText, synonymsFor } from "./search-match";

function words(s: string): string[] {
  return normalizeAzText(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

/** Every term (or a synonym) starts a word of the line; 4+ letters may stand inside one. */
function fits(line: string, terms: string[], spell: (s: string) => string): boolean {
  return terms.every((term) =>
    synonymsFor(term).some((syn) => {
      const s = spell(syn);
      // multi-word synonyms ("dodaq boyası") match as a phrase
      return line.includes(` ${s}`) || (s.length >= 4 && !s.includes(" ") && line.includes(s));
    }),
  );
}

// A title's words, as written and folded, kept: the same few thousand titles
// are compared on every letter typed.
const titleLines = new Map<string, { written: string; folded?: string }>();
function linesOf(title: string) {
  let line = titleLines.get(title);
  if (!line) {
    if (titleLines.size > 30_000) titleLines.clear();
    line = { written: ` ${words(title).join(" ")} ` };
    titleLines.set(title, line);
  }
  return line;
}

let lastQuery: { query: string; terms: string[]; folded: string[] } | null = null;

/**
 * True when every word typed matches the start of a word in the title
 * ("xiao 12" finds "Smartfon Xiaomi 18 Pro 12GB"), as written or however it
 * is spelled ("iphone17", "s 25", "planset" — see foldWords). Typed with
 * Azerbaijani letters it means exactly them: "çan" is not "can", "süd" is not
 * "suda". Known synonyms count ("telefon" finds "Smartfon …"). An empty query
 * matches everything.
 */
export function matchesQuery(title: string, query: string): boolean {
  if (lastQuery?.query !== query) {
    const exact = /[əöüçşğ]/.test(normalizeAzText(query));
    lastQuery = { query, terms: words(query), folded: exact ? [] : foldWords(query).split(" ").filter(Boolean) };
  }
  const { terms, folded } = lastQuery;
  if (terms.length === 0) return true;
  const line = linesOf(title);
  if (fits(line.written, terms, normalizeAzText)) return true;
  if (folded.length === 0) return false;
  line.folded ??= ` ${foldWords(title)} `;
  return fits(line.folded, folded, foldWords);
}

/** "≤ 10 ₼", "10–50 ₼", "1000+ ₼" for a price preset. */
export function priceRangeLabel(p: { min?: number; max?: number }): string {
  if (p.min == null && p.max != null) return `≤ ${p.max} ₼`;
  if (p.min != null && p.max == null) return `${p.min}+ ₼`;
  return `${p.min}–${p.max} ₼`;
}
