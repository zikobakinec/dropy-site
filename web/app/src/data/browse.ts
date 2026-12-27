// The one list behind the search, the categories and the stores' pages
// (migration 0213 of the app's repository): from the server, or from the
// fixtures when VITE_DATA=fixtures.
import type { Lang } from "../i18n/lang";
import type { BrowseAnswer, BrowseSort, Section, Shelf, Suggestion } from "../lib/browse";
import { rpc } from "./rest";

export type BrowseAsk = { query: string | null; filters: Record<string, unknown>; sort: BrowseSort; offset: number; limit: number; lang: Lang };

export interface BrowseSource {
  page(ask: BrowseAsk): Promise<BrowseAnswer>;
  sections(): Promise<Section[]>;
  tree(cat: string, lang: Lang): Promise<Shelf[]>;
  suggest(query: string, lang: Lang): Promise<Suggestion>;
  /** What people search most. */
  popular(): Promise<string[]>;
}

const live: BrowseSource = {
  page: (a) => rpc("browse", { p_query: a.query, p_filters: a.filters, p_sort: a.sort, p_offset: a.offset, p_limit: a.limit, p_lang: a.lang, p_facets: a.offset === 0 }),
  sections: async () => (await rpc<Section[] | null>("browse_tree", { p_cat: null, p_lang: "az" })) ?? [],
  tree: async (cat, lang) => (await rpc<Shelf[] | null>("browse_tree", { p_cat: cat, p_lang: lang })) ?? [],
  suggest: async (query, lang) => (await rpc<Suggestion | null>("browse_suggest", { p_query: query, p_lang: lang })) ?? { hints: [], items: [] },
  popular: async () => ((await rpc<{ query: string }[] | null>("get_popular_searches", { result_limit: 8 })) ?? []).map((r) => r.query),
};

const fixtures = () => import("./browse-fixture").then((m) => m.browseFixture);

// The test written out, as in data/source.ts: the bundler drops the fixtures from production builds.
export const browseSource: BrowseSource = import.meta.env.VITE_DATA === "fixtures"
  ? {
      page: (a) => fixtures().then((s) => s.page(a)),
      sections: () => fixtures().then((s) => s.sections()),
      tree: (cat, lang) => fixtures().then((s) => s.tree(cat, lang)),
      suggest: (query, lang) => fixtures().then((s) => s.suggest(query, lang)),
      popular: () => fixtures().then((s) => s.popular()),
    }
  : live;
