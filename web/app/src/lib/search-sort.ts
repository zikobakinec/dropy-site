// Copied from dropy-aqreqator apps/mobile/src/lib/search-sort.ts so the site lists, sorts and
// searches exactly like the app. Keep the two in step when one changes.

// Axtarış sort + price filter (2026-11-20). "Ən yeni" used to sort by the
// campaign's own start_date — for catalog stores that is the store's sale
// start (often weeks old, often the same for hundreds of products), so a
// store added yesterday did not come first — and the result was then
// reshuffled by store, so the list did not look sorted at all (user report).
// It now means "newest in Dropy" (created_at) and keeps the strict order.
// Price sorts follow the usual shopping-app pattern (Trendyol, Akakçe):
// items with a price first in order, items without a price at the end.
import { parseMoneyInput } from "./money-input";

type Sortable = { priceValue?: number; createdAt?: string; startsAt: string };

/** When the card appeared in Dropy; older cached feeds lack createdAt, so fall back to startsAt. */
export function addedAt(c: Sortable): number {
  const t = Date.parse(c.createdAt ?? c.startsAt);
  return Number.isFinite(t) ? t : 0;
}

export function sortByNewest<T extends Sortable>(items: T[]): T[] {
  return [...items].sort((a, b) => addedAt(b) - addedAt(a));
}

/** Priced items in price order; items without a price keep their order at the end. */
export function sortByPrice<T extends Sortable>(items: T[], direction: "asc" | "desc"): T[] {
  const priced = items.filter((c) => c.priceValue != null);
  const unpriced = items.filter((c) => c.priceValue == null);
  const sign = direction === "asc" ? 1 : -1;
  priced.sort((a, b) => sign * (a.priceValue! - b.priceValue!));
  return [...priced, ...unpriced];
}

export type PriceRange = { min?: number; max?: number };

/** Parses a typed amount ("12,5", " 40 ", "1,500" = 1500; money-input.ts) — empty or invalid means no bound. */
export function parsePriceInput(raw: string): number | undefined {
  const n = parseMoneyInput(raw);
  return n != null && n >= 0 ? n : undefined;
}

export function hasPriceRange(range: PriceRange): boolean {
  return range.min != null || range.max != null;
}

/** With a range set, only priced items inside it; without one, everything. */
export function filterByPrice<T extends Sortable>(items: T[], range: PriceRange): T[] {
  if (!hasPriceRange(range)) return items;
  return items.filter(
    (c) =>
      c.priceValue != null &&
      (range.min == null || c.priceValue >= range.min) &&
      (range.max == null || c.priceValue <= range.max),
  );
}
