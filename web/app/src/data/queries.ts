// TanStack Query hooks over data/source.ts. One shared feed query, like the
// app: every screen reads ["campaigns"] and slices it.
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import type { Campaign } from "../lib/campaign";
import { normalizeAzText, synonymsFor } from "../lib/search-match";
import { source } from "./source";
import { useLang } from "../i18n";
import { localizeCategoryName, localizeSubcategoryName } from "../i18n/category-names";
import type { Lang } from "../i18n/lang";
import type { Category, Subcategory } from "./types";

// Names come from the database in Azerbaijani; Russian and English from the
// app's table (i18n/category-names.ts). One cached query, named per page language.
const categoryNames: Record<Lang, (rows: Category[]) => Category[]> = {
  az: (rows) => rows,
  ru: (rows) => rows.map((c) => ({ ...c, name: localizeCategoryName(c.slug, c.name, "ru") })),
  en: (rows) => rows.map((c) => ({ ...c, name: localizeCategoryName(c.slug, c.name, "en") })),
};
const subcategoryNames: Record<Lang, (rows: Subcategory[]) => Subcategory[]> = {
  az: (rows) => rows,
  ru: (rows) => rows.map((c) => ({ ...c, name: localizeSubcategoryName(c.slug, c.name, "ru") })),
  en: (rows) => rows.map((c) => ({ ...c, name: localizeSubcategoryName(c.slug, c.name, "en") })),
};

const FEED_STALE_MS = 5 * 60_000;
const TAXONOMY_STALE_MS = 60 * 60_000;

export function useFeed() {
  return useQuery({ queryKey: ["campaigns"], queryFn: () => source.feed(), staleTime: FEED_STALE_MS });
}

export function useCategories() {
  const lang = useLang();
  return useQuery({ queryKey: ["categories"], queryFn: () => source.categories(), staleTime: TAXONOMY_STALE_MS, select: categoryNames[lang] });
}

export function useSubcategories() {
  const lang = useLang();
  return useQuery({ queryKey: ["subcategories"], queryFn: () => source.subcategories(), staleTime: TAXONOMY_STALE_MS, select: subcategoryNames[lang] });
}

export function useStores() {
  return useQuery({ queryKey: ["stores"], queryFn: () => source.stores(), staleTime: TAXONOMY_STALE_MS });
}

export function useStore(slug: string) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: ["store", slug],
    queryFn: () => source.store(slug),
    initialData: () => qc.getQueryData<Awaited<ReturnType<typeof source.stores>>>(["stores"])?.find((s) => s.slug === slug),
    enabled: slug.length > 0,
  });
}

/** One deal: shown at once from the feed when it is there, then refreshed with its description and gallery. */
export function useDeal(id: string) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: ["deal", id],
    queryFn: () => source.deal(id),
    placeholderData: () => qc.getQueryData<Campaign[]>(["campaigns"])?.find((c) => c.id === id),
  });
}

export function useStoreDeals(storeId: string | undefined) {
  return useQuery({ queryKey: ["store-deals", storeId], queryFn: () => source.storeDeals(storeId!), enabled: !!storeId, staleTime: 0 });
}

/** Saved deals by id, ended ones included; cards already in the feed are not fetched again. */
export function useDealsByIds(ids: string[]) {
  const feed = useFeed().data;
  return useQuery({
    queryKey: ["deals-by-id", [...ids].sort()],
    queryFn: async () => {
      const inFeed = new Map((feed ?? []).filter((c) => ids.includes(c.id)).map((c) => [c.id, c]));
      const missing = ids.filter((id) => !inFeed.has(id));
      for (const c of missing.length ? await source.byIds(missing) : []) inFeed.set(c.id, c);
      return ids.map((id) => inFeed.get(id)).filter((c): c is Campaign => c != null);
    },
    enabled: ids.length > 0 && feed != null,
    placeholderData: keepPreviousData,
  });
}

/** Server search for `q` (already debounced by the caller). Terms include the app's synonyms. */
export function useSearch(q: string) {
  const feed = useFeed().data;
  const term = q.trim();
  const terms = useMemo(() => synonymsFor(normalizeAzText(term)), [term]);
  return useQuery({
    queryKey: ["search", term],
    queryFn: () => source.search(terms, feed),
    enabled: term.length > 0,
    placeholderData: keepPreviousData,
  });
}
