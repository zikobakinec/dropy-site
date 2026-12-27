// The questions about the list, as hooks: the app's use-browse.ts. While the
// server's list cannot be reached the feed, a file of its own, stands in.
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useLang } from "../i18n";
import type { Lang } from "../i18n/lang";
import { NO_FILTERS, localPage, localTree, readAnswer, toRpc, type BrowseItem, type BrowsePage, type BrowseSort, type Facets, type Filters, type HintItem, type Shelf, type Suggestion } from "../lib/browse";
import { countByCategory } from "../lib/home";
import { useDebounced } from "../lib/use-debounced";
import { browseSource } from "./browse";
import { useFeed } from "./queries";

export const BROWSE_PAGE = 40;
const STALE_MS = 5 * 60_000;
const TREE_STALE_MS = 60 * 60_000;

// What a type is called comes with every answer; a page opened by a link knows
// only its slug until then.
const typeNames = new Map<string, string>();
export const typeName = (slug: string, lang: Lang): string | undefined => typeNames.get(`${lang}:${slug}`);
function learnTypes(types: { v: string; l?: string }[], lang: Lang) {
  for (const x of types) if (x.l) typeNames.set(`${lang}:${x.v}`, x.l);
}

export type Browsed = {
  items: BrowseItem[];
  total: number;
  facets: Facets | null;
  /** The words that were searched instead of the typed ones. */
  corrected: string | null;
  /** Nothing has the words: these are close in meaning. */
  near: boolean;
  state: "loading" | "failed" | "ready";
  /** The last choice is on its way; what is on the screen belongs to the one before. */
  updating: boolean;
  hasNext: boolean;
  isFetchingNext: boolean;
  fetchNext: () => void;
  retry: () => void;
};

const NOTHING: BrowsePage = { total: 0, corrected: null, near: false, items: [], facets: null };

export function useBrowse({ query = "", filters, sort }: { query?: string; filters: Filters; sort: BrowseSort }): Browsed {
  const lang = useLang();
  const q = query.trim();
  const words = q.toLocaleLowerCase("az");
  const asked = toRpc(filters);
  const answer = useInfiniteQuery({
    queryKey: ["browse", words, asked, sort, lang],
    staleTime: STALE_MS,
    retry: 1,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const page = readAnswer(await browseSource.page({ query: q || null, filters: asked, sort, offset: pageParam, limit: BROWSE_PAGE, lang }));
      if (page.facets) learnTypes(page.facets.type, lang);
      return page;
    },
    getNextPageParam: (last, pages) => {
      const had = pages.reduce((n, p) => n + p.items.length, 0);
      return last.items.length < BROWSE_PAGE || had >= pages[0]!.total ? undefined : had;
    },
    // Another filter keeps the old cards until the new ones are here; other words do not.
    placeholderData: (previous, before) => (before?.queryKey[1] === words ? previous : undefined),
  });
  const failed = answer.isError && !answer.data;
  const feed = useFeed({ enabled: failed });
  const local = useMemo(
    () => (failed && feed.data ? localPage(feed.data, { query: q, filters, sort }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `filters` is read anew from the address on every render
    [failed, feed.data, q, JSON.stringify(asked), sort],
  );
  const items = useMemo(() => {
    const seen = new Set<string>();
    // A card that moved while the pages were read stands once.
    return (local ? [local] : (answer.data?.pages ?? [])).flatMap((p) => p.items).filter((i) => !seen.has(i.id) && seen.add(i.id));
  }, [local, answer.data]);
  const first = local ?? answer.data?.pages[0] ?? NOTHING;
  return {
    items,
    total: first.total,
    facets: first.facets,
    corrected: answer.isPlaceholderData ? null : first.corrected,
    near: first.near,
    state: local || answer.data ? "ready" : failed && feed.isError ? "failed" : "loading",
    updating: answer.isPlaceholderData,
    hasNext: answer.hasNextPage && !local,
    isFetchingNext: answer.isFetchingNextPage,
    fetchNext: () => void answer.fetchNextPage(),
    retry: () => {
      void answer.refetch();
      void feed.refetch();
    },
  };
}

/** One category's subcategories and kinds with live cards. */
export function useBrowseTree(cat: string | null | undefined): { shelves: Shelf[]; isPending: boolean } {
  const lang = useLang();
  const tree = useQuery({
    queryKey: ["browse-tree", cat, lang],
    enabled: !!cat,
    staleTime: TREE_STALE_MS,
    retry: 1,
    queryFn: async () => {
      const shelves = await browseSource.tree(cat!, lang);
      for (const s of shelves) learnTypes(s.types, lang);
      return shelves;
    },
  });
  const failed = tree.isError && !tree.data;
  const feed = useFeed({ enabled: failed });
  const shelves = useMemo(() => tree.data ?? (failed && cat && feed.data ? localTree(feed.data, cat) : []), [tree.data, failed, cat, feed.data]);
  return { shelves, isPending: !!cat && (tree.isPending || (failed && feed.isPending)) };
}

/** Live cards per category, the markets' products with them; null until known. */
export function useCategoryCounts(): Map<string, number> | null {
  const { data, isError } = useQuery({ queryKey: ["browse-tree", null], staleTime: TREE_STALE_MS, retry: 1, queryFn: browseSource.sections });
  const feed = useFeed({ enabled: isError && !data }).data;
  return useMemo(() => (data ? new Map(data.map((s) => [s.v, s.n])) : isError && feed ? countByCategory(feed) : null), [data, isError, feed]);
}

export function usePopularSearches() {
  return useQuery({ queryKey: ["popular-searches"], staleTime: TREE_STALE_MS, retry: false, queryFn: browseSource.popular });
}

/** The products opened most in the last week, for the empty search box. */
export function useMostViewed(enabled: boolean): HintItem[] {
  const { data } = useQuery({ queryKey: ["browse-viewed"], enabled, staleTime: TREE_STALE_MS, retry: false, queryFn: () => browseSource.suggest("", "az") });
  return data?.items ?? [];
}

const NO_SUGGESTION: Suggestion = { hints: [], items: [] };

/** What is offered while someone types; from the feed when the server is not reached and the feed is here already. */
export function useSuggest(text: string): Suggestion {
  const lang = useLang();
  const typed = text.trim();
  const q = useDebounced(typed, 160);
  const on = q.length >= 2 && typed.length >= 2;
  const { data, isError } = useQuery({
    queryKey: ["browse-suggest", q.toLocaleLowerCase("az"), lang],
    enabled: on,
    staleTime: STALE_MS,
    retry: false,
    // The letters come fast: the last offer stands until the next one is here.
    placeholderData: (previous) => previous,
    queryFn: async () => {
      const s = await browseSource.suggest(q, lang);
      learnTypes(s.hints.filter((h) => h.t === "type"), lang);
      return s;
    },
  });
  const feed = useFeed({ enabled: false }).data;
  return useMemo(() => {
    if (!on) return NO_SUGGESTION;
    if (!isError) return data ?? NO_SUGGESTION;
    const found = localPage(feed ?? [], { query: q, filters: NO_FILTERS, sort: "best" }).items.slice(0, 4);
    return { hints: [], items: found.flatMap(({ deal: c }) => (c ? [{ id: c.id, title: c.title, price: c.priceValue ?? null, old_price: null, market: false, store: c.store?.name ?? "", image_url: c.imageUrl ?? null }] : [])) };
  }, [on, isError, data, feed, q]);
}
