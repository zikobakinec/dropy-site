// Copied from dropy-aqreqator apps/mobile/src/lib/subcategory-remainder.ts so the site lists, sorts and
// searches exactly like the app. Keep the two in step when one changes.

// "Digər" (migration 0042) is a catch-all subcategory per category, never
// auto-assigned by the ingestion classifier — a campaign only ever gets it
// hand-picked in the self-service form, so almost every real campaign under
// it just has subcategory_id null. Its real count/membership is everything
// NOT matching one of the category's other, named subcategories — shared
// here so bolmeler.tsx (count) and kateqoriya/[slug].tsx (filter) can't
// define "unclassified" two different ways and drift apart again (exactly
// what happened before this file existed: the count showed a remainder,
// the filter matched a literal, near-always-empty subcategory_id).
export function isDigerSubcategorySlug(slug: string): boolean {
  return slug.endsWith("-diger");
}

export function namedSubcategorySlugs(subcategories: { slug: string }[]): Set<string> {
  return new Set(subcategories.filter((s) => !isDigerSubcategorySlug(s.slug)).map((s) => s.slug));
}

export function isInDigerRemainder(
  campaignSubcategorySlug: string | null | undefined,
  namedSlugs: Set<string>,
): boolean {
  // An empty namedSlugs set has no real "remainder" concept — either the
  // category's subcategories haven't loaded yet, or (the top-level "Digər"
  // category itself, migration 0042 deliberately gives it none) it's a
  // category with zero named subcategories at all. Naively reading "matches
  // nothing excluded" as "matches everything" is exactly the bug this
  // function exists to prevent (confirmed live: a deep link into
  // /kateqoriya/diger?sub=diger-diger rendered the whole unfiltered
  // category) — so an empty set matches nothing instead.
  if (namedSlugs.size === 0) return false;
  return !campaignSubcategorySlug || !namedSlugs.has(campaignSubcategorySlug);
}

/**
 * The subcategory chips worth showing for one category: only those with at
 * least one of `campaigns` (the category's active campaigns) in them, the
 * busiest first, and the two catch-alls — "Mağaza kampaniyaları" and
 * "Digər" — after the real product groups (2026-10-16 tree: ~8
 * subcategories per category, an empty chip is noise).
 */
export function visibleSubcategories<S extends { slug: string }>(
  subcategories: S[],
  campaigns: { subcategorySlug?: string | null }[],
): { sub: S; count: number }[] {
  const named = namedSubcategorySlugs(subcategories);
  const isCatchAll = (slug: string) => isDigerSubcategorySlug(slug) || slug.endsWith("-kampaniyalar");
  return subcategories
    .map((sub) => ({
      sub,
      count: isDigerSubcategorySlug(sub.slug)
        ? campaigns.filter((c) => isInDigerRemainder(c.subcategorySlug, named)).length
        : campaigns.filter((c) => c.subcategorySlug === sub.slug).length,
    }))
    .filter((x) => x.count > 0)
    .sort((a, b) => Number(isCatchAll(a.sub.slug)) - Number(isCatchAll(b.sub.slug)) || b.count - a.count);
}
