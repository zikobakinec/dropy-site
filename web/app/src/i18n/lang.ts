// The site's language comes from the address: /app/… is Azerbaijani,
// /app/ru/… Russian, /app/en/… English (paths inside the router's /app basename).
export const LANGS = ["az", "ru", "en"] as const;
export type Lang = (typeof LANGS)[number];

export const LANG_KEY = "dropy-web-lang";

/** "/ru/axtaris" → "ru"; anything else → "az". */
export function langOf(pathname: string): Lang {
  const m = /^\/(ru|en)(?=\/|$)/.exec(pathname);
  return (m?.[1] as Lang | undefined) ?? "az";
}

export const prefixOf = (lang: Lang) => (lang === "az" ? "" : `/${lang}`);

/** The same page without its language prefix: "/ru/axtaris" → "/axtaris", "/ru" → "/". */
export function stripLang(pathname: string): string {
  const rest = pathname.replace(/^\/(ru|en)(?=\/|$)/, "");
  return rest === "" ? "/" : rest;
}

/** The same page in another language. */
export function switchLang(pathname: string, to: Lang): string {
  const bare = stripLang(pathname);
  const prefix = prefixOf(to);
  if (!prefix) return bare;
  return bare === "/" ? prefix : prefix + bare;
}

/** Locale for numbers and sorting. */
export const LOCALE: Record<Lang, string> = { az: "az", ru: "ru", en: "en" };

/** A saved choice, or Russian for a Russian-language browser on its first visit; null = stay. */
export function preferredLang(stored: string | null, browser: readonly string[]): Lang | null {
  if (stored === "az" || stored === "ru" || stored === "en") return stored;
  if (stored == null && browser[0]?.toLowerCase().startsWith("ru")) return "ru";
  return null;
}
