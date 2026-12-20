// Filters and sort orders for the category, search and store pages. Same rules
// as the app's Axtarış screen (apps/mobile/app/(tabs)/axtaris.tsx): price range
// keeps priced items only, "Ən yeni" is strict created_at order, "Bitmək üzrə"
// is the app's endingSoon() window, and the other orders spread stores so one
// big catalog never fills a screen. Filter state lives in the URL, so a filtered
// page can be bookmarked and shared.
import { discountPercent, endingSoon, type Campaign } from "./campaign";
import { rankForBrowse, rankSearchResults } from "./search-ranking";
import { filterByPrice, parsePriceInput, sortByNewest, sortByPrice, type PriceRange, type SortKey } from "./search-sort";
import { spreadStores } from "./store-diversity";
import { isDigerSubcategorySlug, isInDigerRemainder, namedSubcategorySlugs } from "./subcategory-remainder";

export type WebSort = Exclude<SortKey, "nearest">;

export const SORTS: { key: WebSort; label: string }[] = [
  { key: "relevant", label: "Ən uyğun" },
  { key: "discount", label: "Ən böyük endirim" },
  { key: "priceAsc", label: "Ucuzdan bahaya" },
  { key: "priceDesc", label: "Bahadan ucuza" },
  { key: "new", label: "Ən yeni" },
  { key: "ending", label: "Bitmək üzrə" },
];

export const DISCOUNT_STEPS = [10, 20, 30, 50, 70] as const;
export const CITIES = ["Bakı", "Sumqayıt", "Gəncə", "Xırdalan", "Mingəçevir", "Naxçıvan"] as const;

export type Filters = {
  categories: string[];
  subcategories: string[];
  stores: string[];
  minDiscount: number;
  price: PriceRange;
  city: string | null;
  endingOnly: boolean;
  sort: WebSort;
};

export const EMPTY_FILTERS: Filters = { categories: [], subcategories: [], stores: [], minDiscount: 0, price: {}, city: null, endingOnly: false, sort: "relevant" };

const list = (v: string | null) => (v ? v.split(",").map((s) => s.trim()).filter(Boolean) : []);

export function parseFilters(params: URLSearchParams): Filters {
  const sort = params.get("sort");
  const min = Number(params.get("endirim"));
  return {
    categories: list(params.get("kat")),
    subcategories: list(params.get("alt")),
    stores: list(params.get("magaza")),
    minDiscount: Number.isFinite(min) && min > 0 ? Math.min(min, 99) : 0,
    price: { min: parsePriceInput(params.get("min") ?? ""), max: parsePriceInput(params.get("max") ?? "") },
    city: params.get("seher") || null,
    endingOnly: params.get("bitir") === "1",
    sort: SORTS.some((s) => s.key === sort) ? (sort as WebSort) : "relevant",
  };
}

/** Writes the filters into `params` (keeps other keys such as q); empty values are removed. */
export function writeFilters(params: URLSearchParams, f: Filters): URLSearchParams {
  const out = new URLSearchParams(params);
  const set = (k: string, v: string | null) => (v ? out.set(k, v) : out.delete(k));
  set("kat", f.categories.join(","));
  set("alt", f.subcategories.join(","));
  set("magaza", f.stores.join(","));
  set("endirim", f.minDiscount > 0 ? String(f.minDiscount) : null);
  set("min", f.price.min != null ? String(f.price.min) : null);
  set("max", f.price.max != null ? String(f.price.max) : null);
  set("seher", f.city);
  set("bitir", f.endingOnly ? "1" : null);
  set("sort", f.sort === "relevant" ? null : f.sort);
  out.delete("sehife");
  return out;
}

export function activeFilterCount(f: Filters, fixed: { category?: boolean; store?: boolean } = {}): number {
  return (
    (fixed.category ? 0 : f.categories.length) +
    f.subcategories.length +
    (fixed.store ? 0 : f.stores.length) +
    (f.minDiscount > 0 ? 1 : 0) +
    (f.price.min != null || f.price.max != null ? 1 : 0) +
    (f.city ? 1 : 0) +
    (f.endingOnly ? 1 : 0)
  );
}

/** A category's subcategories by the category's slug ("Digər" of category X is "X-diger"). */
export type SubcategoriesOf = (categorySlug: string) => { slug: string }[];

function matchesSubcategories(c: Campaign, selected: string[], subcategoriesOf: SubcategoriesOf): boolean {
  if (selected.length === 0) return true;
  if (c.subcategorySlug && selected.includes(c.subcategorySlug)) return true;
  // "Digər" = the category's deals that fit none of its named subcategories (the app's remainder rule).
  return selected.some((slug) => {
    if (!isDigerSubcategorySlug(slug)) return false;
    const category = slug.slice(0, -"-diger".length);
    return c.category === category && isInDigerRemainder(c.subcategorySlug, namedSubcategorySlugs(subcategoriesOf(category)));
  });
}

export function matchesCity(c: Campaign, city: string | null): boolean {
  if (!city) return true;
  const needle = city.toLocaleLowerCase("az");
  return c.locations.some((l) => l.toLocaleLowerCase("az").includes(needle));
}

/** Every filter except the sort. `skip` leaves one facet out (for that facet's own option counts). */
export function applyFilters(items: Campaign[], f: Filters, subcategoriesOf: SubcategoriesOf = () => [], now: number = Date.now(), skip?: keyof Filters): Campaign[] {
  let out = items;
  if (skip !== "categories" && f.categories.length) out = out.filter((c) => f.categories.includes(c.category));
  if (skip !== "subcategories" && f.subcategories.length) out = out.filter((c) => matchesSubcategories(c, f.subcategories, subcategoriesOf));
  if (skip !== "stores" && f.stores.length) out = out.filter((c) => f.stores.includes(c.storeSlug));
  if (skip !== "minDiscount" && f.minDiscount > 0) out = out.filter((c) => discountPercent(c) >= f.minDiscount);
  if (skip !== "city" && f.city) out = out.filter((c) => matchesCity(c, f.city));
  if (skip !== "endingOnly" && f.endingOnly) out = out.filter((c) => endingSoon(c, now));
  if (skip !== "price") out = filterByPrice(out, f.price);
  return out;
}

/** The app's sort orders. `searching`: the list is a server search result (keeps its relevance tiers). */
export function sortItems<T extends Campaign & { searchTier?: number }>(items: T[], sort: WebSort, searching = false, now: number = Date.now()): T[] {
  switch (sort) {
    case "new":
      return sortByNewest(items);
    case "priceAsc":
      return sortByPrice(items, "asc");
    case "priceDesc":
      return sortByPrice(items, "desc");
    case "discount":
      return spreadStores([...items].sort((a, b) => discountPercent(b) - discountPercent(a)));
    case "ending":
      return spreadStores(items.filter((c) => endingSoon(c, now)).sort((a, b) => Date.parse(a.endsAt) - Date.parse(b.endsAt)));
    case "relevant":
    default:
      return searching ? rankSearchResults(items) : rankForBrowse(items, now);
  }
}

/** Option counts for a facet: how many items each value would give with the other filters applied. */
export function facetCounts(items: Campaign[], key: (c: Campaign) => string | undefined): Map<string, number> {
  const m = new Map<string, number>();
  for (const c of items) {
    const k = key(c);
    if (k) m.set(k, (m.get(k) ?? 0) + 1);
  }
  return m;
}

export const PAGE_SIZE = 40;
