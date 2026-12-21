import { az, type Key } from "./az";
import { en } from "./en";
import type { Lang } from "./lang";
import { ru } from "./ru";

const DICT: Record<Lang, Record<Key, string>> = { az, ru, en };

export type Vars = Record<string, string | number>;

export function translate(lang: Lang, key: Key, vars?: Vars): string {
  const text = DICT[lang][key] ?? az[key];
  return vars ? text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : text;
}

