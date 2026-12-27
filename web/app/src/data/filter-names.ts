// What the filter groups and their values are called on the page: the app's use-filter-names.ts.
import { useMemo } from "react";
import { useT, type Key } from "../i18n";
import type { Applied, Facets, Filters, Group } from "../lib/browse";
import { priceRangeLabel } from "../lib/category-browse";
import { typeName } from "./browse-queries";
import { useCategories, useStores, useSubcategories } from "./queries";

const ATTRS = ["model", "cins", "ekran", "ekrannov", "keyfiyyet", "hz", "yaddas", "ram", "cpu", "gpu", "btu", "kq", "ml", "reng"];

/** A feature the site does not know yet (the server is newer) has no title: it is not offered. */
export const knowsGroup = (group: Group) => !group.startsWith("attr:") || ATTRS.includes(group.slice(5));

export function useFilterNames(facets: Facets | null) {
  const { t, lang } = useT();
  const { data: categories } = useCategories();
  const { data: subcategories } = useSubcategories();
  const { data: stores } = useStores();
  const cats = useMemo(() => new Map((categories ?? []).map((c) => [c.slug, c.name])), [categories]);
  const subs = useMemo(() => new Map((subcategories ?? []).map((s) => [s.slug, s.name])), [subcategories]);
  const shops = useMemo(() => new Map((stores ?? []).map((s) => [s.slug, s])), [stores]);

  const groupName = (group: Group): string => t((group.startsWith("attr:") ? `b.attr.${group.slice(5)}` : `b.group.${group}`) as Key);

  const valueName = (group: Group, value: string): string => {
    if (group === "cat") return cats.get(value) ?? "";
    if (group === "sub") return subs.get(value) ?? "";
    if (group === "type") return facets?.type.find((x) => x.v === value)?.l ?? typeName(value, lang) ?? "";
    if (group === "store") return shops.get(value)?.name ?? facets?.store.find((x) => x.v === value)?.l ?? value;
    if (group.startsWith("attr:")) return facets?.attrs.find((a) => a.k === group.slice(5))?.o.find((x) => x.v === value)?.l ?? value;
    return value;
  };

  const daysName = (days: number) => (days === 1 ? t("b.lastDay") : t("b.lastDays", { count: days }));

  const appliedName = (a: Applied, f: Filters): string => {
    if (a.value !== undefined) return valueName(a.group, a.value);
    if (a.group === "price") return priceRangeLabel(f.price);
    if (a.group === "pct") return `${f.pct}%+`;
    if (a.group === "days") return daysName(f.days);
    return groupName(a.group);
  };

  return { groupName, valueName, appliedName, daysName, storeLogo: (slug: string) => shops.get(slug)?.logoUrl };
}
export type FilterNames = ReturnType<typeof useFilterNames>;
