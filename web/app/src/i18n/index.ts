import { useLocation } from "react-router";
import { paths } from "../lib/links";
import type { Key } from "./az";
import { LOCALE, langOf, prefixOf, type Lang } from "./lang";
import { translate, type Vars } from "./translate";

export type { Key, Lang };
export { translate };
export { LANGS, LANG_KEY, langOf, preferredLang, stripLang, switchLang } from "./lang";

/** The page's language, read from the address (inside the router). */
export function useLang(): Lang {
  return langOf(useLocation().pathname);
}

export function useT() {
  const lang = useLang();
  const t = (key: Key, vars?: Vars) => translate(lang, key, vars);
  /** A number in the page's language: 13 114 / 13 114 / 13,114. */
  const num = (n: number) => n.toLocaleString(LOCALE[lang]);
  return { t, lang, num };
}

type Paths = typeof paths;

function prefixed(lang: Lang): Paths {
  const p = prefixOf(lang);
  if (!p) return paths;
  return {
    home: p,
    search: (q?: string) => p + paths.search(q),
    category: (slug: string) => p + paths.category(slug),
    deal: (id: string) => p + paths.deal(id),
    store: (slug: string) => p + paths.store(slug),
    stores: p + paths.stores,
    saved: p + paths.saved,
    profile: p + paths.profile,
    compareList: (q) => p + paths.compareList(q),
    compare: (q) => p + paths.compare(q),
    product: (url: string) => p + paths.product(url),
  } as Paths;
}

const BY_LANG: Record<Lang, Paths> = { az: paths, ru: prefixed("ru"), en: prefixed("en") };

/** The site's paths in the page's language. */
export function usePaths(): Paths {
  return BY_LANG[useLang()];
}
