// Copied from dropy-aqreqator apps/mobile/src/lib/category-browse.ts so the site lists, sorts and
// searches exactly like the app. Keep the two in step when one changes.

// Browsing one big store inside a category (user, 2026-12-03: Elektronika →
// Baku Electronics was one flat list of 162 phones, laptops and fridges —
// "1 məhsula görə 100-lərlə məhsula baxmaq məcburiyyəti"). Same pattern as
// Trendyol / Wolt / Amazon store pages: the store's deals split into product
// type sections (a few cards each + "Hamısına bax"), a search box that looks
// only inside what is on screen, and price sort / price range.

import { normalizeAzText, synonymsFor } from "./search-match";
import { isDigerSubcategorySlug, isInDigerRemainder, namedSubcategorySlugs, visibleSubcategories } from "./subcategory-remainder";

function words(s: string): string[] {
  return normalizeAzText(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

/**
 * True when every word typed matches the start of a word in the title
 * ("xiao 12" finds "Smartfon Xiaomi 18 Pro 12GB"). Known synonyms count
 * ("telefon" finds "Smartfon …"). An empty query matches everything.
 */
export function matchesQuery(title: string, query: string): boolean {
  const q = words(query);
  if (q.length === 0) return true;
  const titleWords = words(title);
  const titleText = ` ${titleWords.join(" ")} `;
  return q.every((term) =>
    synonymsFor(term).some((syn) => {
      const s = normalizeAzText(syn);
      // multi-word synonyms ("dodaq boyası") match as a phrase
      if (s.includes(" ")) return titleText.includes(` ${s}`);
      return titleWords.some((w) => w.startsWith(s) || (s.length >= 4 && w.includes(s)));
    }),
  );
}

export type SubSection<C> = { slug: string; name: string; campaigns: C[] };

/**
 * One store's deals split by product type, busiest first and the catch-alls
 * ("Mağaza kampaniyaları", "Digər") last — the order of the chips above.
 * Returns an empty list when there is nothing to split (one type only, or
 * subcategories not loaded yet): the caller then shows the plain list.
 */
export function groupBySubcategory<C extends { subcategorySlug?: string | null }>(
  campaigns: C[],
  subcategories: { slug: string; name: string }[],
): SubSection<C>[] {
  if (subcategories.length === 0) return [];
  const named = namedSubcategorySlugs(subcategories);
  const sections = visibleSubcategories(subcategories, campaigns).map(({ sub }) => ({
    slug: sub.slug,
    name: sub.name,
    campaigns: isDigerSubcategorySlug(sub.slug)
      ? campaigns.filter((c) => isInDigerRemainder(c.subcategorySlug, named))
      : campaigns.filter((c) => c.subcategorySlug === sub.slug),
  }));
  return sections.length > 1 ? sections : [];
}

/** "≤ 10 ₼", "10–50 ₼", "1000+ ₼" for a price preset. */
export function priceRangeLabel(p: { min?: number; max?: number }): string {
  if (p.min == null && p.max != null) return `≤ ${p.max} ₼`;
  if (p.min != null && p.max == null) return `${p.min}+ ₼`;
  return `${p.min}–${p.max} ₼`;
}
