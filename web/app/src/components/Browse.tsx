import { Checkbox, Dialog } from "radix-ui";
import { Check, SlidersHorizontal, X } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router";
import { useCategories, useSubcategories } from "../data/queries";
import type { Subcategory } from "../data/types";
import {
  CITIES,
  DISCOUNT_STEPS,
  EMPTY_FILTERS,
  PAGE_SIZE,
  SORTS,
  activeFilterCount,
  applyFilters,
  facetCounts,
  matchesCity,
  parseFilters,
  sortItems,
  writeFilters,
  type Filters,
  type WebSort,
} from "../lib/browse";
import type { Campaign } from "../lib/campaign";
import { priceRangeLabel } from "../lib/category-browse";
import { PRICE_PRESETS, parsePriceInput } from "../lib/search-sort";
import { visibleSubcategories } from "../lib/subcategory-remainder";
import { DealCard } from "./DealCard";
import { ErrorState, SkeletonGrid } from "./States";
import { useT, type Key } from "../i18n";

type Fixed = { category?: string; store?: string };

type Props = {
  items: (Campaign & { searchTier?: number })[] | undefined;
  isError?: boolean;
  onRetry?: () => void;
  fixed?: Fixed;
  searching?: boolean;
  empty: ReactNode;
  renderAction?: (deal: Campaign) => ReactNode;
};

function Check1({ checked, onChange, label, count }: { checked: boolean; onChange: (v: boolean) => void; label: string; count?: number }) {
  return (
    <label className="check-row">
      <Checkbox.Root className="check" checked={checked} onCheckedChange={(v) => onChange(v === true)}>
        <Checkbox.Indicator>
          <Check aria-hidden="true" />
        </Checkbox.Indicator>
      </Checkbox.Root>
      <span className="check-label">{label}</span>
      {count != null && <span className="check-count num">{count}</span>}
    </label>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="filter-group">
      <legend>{title}</legend>
      {children}
    </fieldset>
  );
}

function toggle(list: string[], v: string, on: boolean): string[] {
  return on ? [...new Set([...list, v])] : list.filter((x) => x !== v);
}

const SHOW_STORES = 8;

function FilterPanel({ base, f, set, fixed, subOf }: { base: Campaign[]; f: Filters; set: (p: Partial<Filters>) => void; fixed: Fixed; subOf: (cat: string) => Subcategory[] }) {
  const { data: categories } = useCategories();
  const { t } = useT();
  const [storeQuery, setStoreQuery] = useState("");
  const [allStores, setAllStores] = useState(false);
  const [minText, setMinText] = useState(f.price.min?.toString() ?? "");
  const [maxText, setMaxText] = useState(f.price.max?.toString() ?? "");
  const now = Date.now();

  const catCounts = useMemo(() => facetCounts(applyFilters(base, f, subOf, now, "categories"), (c) => c.category), [base, f, subOf, now]);
  const storeBase = useMemo(() => applyFilters(base, f, subOf, now, "stores"), [base, f, subOf, now]);
  const storeCounts = useMemo(() => facetCounts(storeBase, (c) => c.storeSlug), [storeBase]);
  const storeNames = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of base) if (c.store) m.set(c.storeSlug, c.store.name);
    return m;
  }, [base]);
  const subCategory = fixed.category ?? (f.categories.length === 1 ? f.categories[0] : undefined);
  const subBase = useMemo(() => applyFilters(base, f, subOf, now, "subcategories"), [base, f, subOf, now]);
  const subs = subCategory ? visibleSubcategories(subOf(subCategory), subBase.filter((c) => c.category === subCategory)) : [];
  const cityBase = useMemo(() => applyFilters(base, f, subOf, now, "city"), [base, f, subOf, now]);

  const stores = [...storeCounts.entries()]
    .map(([slug, count]) => ({ slug, count, name: storeNames.get(slug) ?? slug }))
    .filter((s) => !storeQuery || s.name.toLocaleLowerCase("az").includes(storeQuery.toLocaleLowerCase("az")))
    .sort((a, b) => Number(f.stores.includes(b.slug)) - Number(f.stores.includes(a.slug)) || b.count - a.count);
  const shownStores = allStores || storeQuery ? stores : stores.slice(0, SHOW_STORES);

  const applyPrice = () => set({ price: { min: parsePriceInput(minText), max: parsePriceInput(maxText) } });

  return (
    <div className="filters">
      {!fixed.category && categories && (
        <Group title={t("f.category")}>
          {categories
            .filter((c) => (catCounts.get(c.slug) ?? 0) > 0 || f.categories.includes(c.slug))
            .map((c) => (
              <Check1 key={c.slug} label={c.name} count={catCounts.get(c.slug) ?? 0} checked={f.categories.includes(c.slug)} onChange={(on) => set({ categories: toggle(f.categories, c.slug, on), subcategories: [] })} />
            ))}
        </Group>
      )}
      {subs.length > 1 && (
        <Group title={t("f.subcategory")}>
          {subs.map(({ sub, count }) => (
            <Check1 key={sub.slug} label={sub.name} count={count} checked={f.subcategories.includes(sub.slug)} onChange={(on) => set({ subcategories: toggle(f.subcategories, sub.slug, on) })} />
          ))}
        </Group>
      )}
      {!fixed.store && stores.length + f.stores.length > 1 && (
        <Group title={t("f.store")}>
          {storeCounts.size > SHOW_STORES && (
            <input className="filter-input" type="search" placeholder={t("f.storePlaceholder")} aria-label={t("f.storeSearch")} value={storeQuery} onChange={(e) => setStoreQuery(e.target.value)} />
          )}
          {shownStores.map((s) => (
            <Check1 key={s.slug} label={s.name} count={s.count} checked={f.stores.includes(s.slug)} onChange={(on) => set({ stores: toggle(f.stores, s.slug, on) })} />
          ))}
          {!storeQuery && stores.length > SHOW_STORES && (
            <button type="button" className="text-btn" onClick={() => setAllStores((v) => !v)}>
              {allStores ? t("f.less") : t("f.allStores", { n: stores.length })}
            </button>
          )}
        </Group>
      )}
      <Group title={t("f.discount")}>
        <div className="chip-set" role="radiogroup" aria-label={t("f.minDiscount")}>
          {[0, ...DISCOUNT_STEPS].map((v) => (
            <button key={v} type="button" role="radio" aria-checked={f.minDiscount === v} className={f.minDiscount === v ? "chip on" : "chip"} onClick={() => set({ minDiscount: v })}>
              {v === 0 ? t("f.all") : `${v}%+`}
            </button>
          ))}
        </div>
      </Group>
      <Group title={t("f.price")}>
        <form
          className="price-row"
          onSubmit={(e) => {
            e.preventDefault();
            applyPrice();
          }}
        >
          <input className="filter-input num" inputMode="decimal" placeholder={t("f.min")} aria-label={t("f.minAria")} value={minText} onChange={(e) => setMinText(e.target.value)} onBlur={applyPrice} />
          <span aria-hidden="true">–</span>
          <input className="filter-input num" inputMode="decimal" placeholder={t("f.max")} aria-label={t("f.maxAria")} value={maxText} onChange={(e) => setMaxText(e.target.value)} onBlur={applyPrice} />
        </form>
        <div className="chip-set">
          {PRICE_PRESETS.map((p) => {
            const on = f.price.min === p.min && f.price.max === p.max;
            return (
              <button
                key={priceRangeLabel(p)}
                type="button"
                aria-pressed={on}
                className={on ? "chip on" : "chip"}
                onClick={() => {
                  setMinText(on ? "" : (p.min?.toString() ?? ""));
                  setMaxText(on ? "" : (p.max?.toString() ?? ""));
                  set({ price: on ? {} : p });
                }}
              >
                {priceRangeLabel(p)}
              </button>
            );
          })}
        </div>
        <p className="filter-hint">{t("f.priceHint")}</p>
      </Group>
      <Group title={t("f.city")}>
        <div className="chip-set" role="radiogroup" aria-label={t("f.city")}>
          <button type="button" role="radio" aria-checked={!f.city} className={!f.city ? "chip on" : "chip"} onClick={() => set({ city: null })}>
            {t("f.all")}
          </button>
          {CITIES.filter((c) => f.city === c || cityBase.some((d) => matchesCity(d, c))).map((c) => (
            <button key={c} type="button" role="radio" aria-checked={f.city === c} className={f.city === c ? "chip on" : "chip"} onClick={() => set({ city: c })}>
              {t(`city.${c}` as Key)}
            </button>
          ))}
        </div>
      </Group>
      <Group title={t("f.time")}>
        <Check1 label={t("f.endingOnly")} checked={f.endingOnly} onChange={(on) => set({ endingOnly: on })} />
      </Group>
    </div>
  );
}

/** Filters on the left, a sortable card grid on the right; on phones the filters open in a sheet. */
export function Browse({ items, isError, onRetry, fixed = {}, searching = false, empty, renderAction }: Props) {
  const [params, setParams] = useSearchParams();
  const f = useMemo(() => parseFilters(params), [params]);
  const { data: allSubs } = useSubcategories();
  const { data: categories } = useCategories();
  const { t, num } = useT();
  const [shown, setShown] = useState(PAGE_SIZE);
  const [sheet, setSheet] = useState(false);
  const key = params.toString();
  const [lastKey, setLastKey] = useState(key);
  if (key !== lastKey) {
    setLastKey(key);
    setShown(PAGE_SIZE);
  }

  const subOf = useMemo(() => {
    const idBySlug = new Map((categories ?? []).map((c) => [c.slug, c.id]));
    return (cat: string) => (allSubs ?? []).filter((s) => s.categoryId === idBySlug.get(cat));
  }, [allSubs, categories]);

  const set = (p: Partial<Filters>) => setParams(writeFilters(params, { ...f, ...p }), { replace: true, preventScrollReset: true });
  const reset = () => setParams(writeFilters(params, { ...EMPTY_FILTERS, sort: f.sort }), { replace: true, preventScrollReset: true });

  const base = useMemo(() => (items ?? []).filter((c) => (!fixed.category || c.category === fixed.category) && (!fixed.store || c.storeSlug === fixed.store)), [items, fixed.category, fixed.store]);
  const results = useMemo(() => sortItems(applyFilters(base, f, subOf), f.sort, searching), [base, f, subOf, searching]);
  const active = activeFilterCount(f, { category: !!fixed.category, store: !!fixed.store });

  const panel = <FilterPanel base={base} f={f} set={set} fixed={fixed} subOf={subOf} />;

  return (
    <div className="browse">
      <aside className="browse-side" aria-label={t("f.title")}>
        <div className="side-head">
          <h2>{t("f.title")}</h2>
          {active > 0 && (
            <button type="button" className="text-btn" onClick={reset}>
              {t("f.clear")}
            </button>
          )}
        </div>
        {items ? panel : <div className="skel" style={{ height: 420, borderRadius: 18 }} />}
      </aside>
      <div className="browse-main">
        <div className="browse-bar">
          <p className="result-count" aria-live="polite">
            {items ? (
              <>
                <b className="num">{num(results.length)}</b> {t("f.unit")}
              </>
            ) : (
              t("f.loading")
            )}
          </p>
          <Dialog.Root open={sheet} onOpenChange={setSheet}>
            <Dialog.Trigger className="btn btn-soft filters-btn">
              <SlidersHorizontal aria-hidden="true" />
              {t("f.title")}{active > 0 ? ` (${active})` : ""}
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="overlay" />
              <Dialog.Content className="sheet" aria-describedby={undefined}>
                <div className="side-head">
                  <Dialog.Title asChild>
                    <h2>{t("f.title")}</h2>
                  </Dialog.Title>
                  <Dialog.Close className="icon-btn" aria-label={t("close")}>
                    <X aria-hidden="true" />
                  </Dialog.Close>
                </div>
                {items && panel}
                <div className="sheet-foot">
                  {active > 0 && (
                    <button type="button" className="btn btn-ghost" onClick={reset}>
                      {t("f.clear")}
                    </button>
                  )}
                  <Dialog.Close className="btn btn-dark btn-block">{t("f.show", { n: num(results.length) })}</Dialog.Close>
                </div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
          <label className="sort">
            <span>{t("f.sort")}</span>
            <select value={f.sort} onChange={(e) => set({ sort: e.target.value as WebSort })}>
              {SORTS.map((s) => (
                <option key={s.key} value={s.key}>
                  {t(`sort.${s.key}`)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {isError ? (
          <ErrorState onRetry={onRetry} compact />
        ) : !items ? (
          <SkeletonGrid count={12} />
        ) : results.length === 0 ? (
          active > 0 ? (
            <div className="state compact">
              <h3>{t("f.noneTitle")}</h3>
              <p>{t("f.noneText")}</p>
              <button type="button" className="btn btn-dark" onClick={reset}>
                {t("f.clearAll")}
              </button>
            </div>
          ) : (
            empty
          )
        ) : (
          <>
            <ul className="deal-grid" style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {results.slice(0, shown).map((d, i) => (
                <li key={d.id}>
                  <DealCard deal={d} eager={i < 4} action={renderAction?.(d)} />
                </li>
              ))}
            </ul>
            {results.length > shown && (
              <div className="more-row">
                <p className="muted num">
                  {shown} / {num(results.length)}
                </p>
                <button type="button" className="btn btn-dark" onClick={() => setShown((s) => s + PAGE_SIZE)}>
                  {t("f.more", { n: Math.min(PAGE_SIZE, results.length - shown) })}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
