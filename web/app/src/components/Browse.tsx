// The list of every page that shows many cards (2026-12-27): filters with
// counts beside it (on a phone in a sheet), what is chosen and the order over
// it. The choices live in the address, so a page can be shared and gone back to.
import { Checkbox, Dialog } from "radix-ui";
import { BadgePercent, Check, ChevronDown, Search, SlidersHorizontal, Sparkles, TrendingDown, Trophy, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router";
import { useBrowse, type Browsed } from "../data/browse-queries";
import { knowsGroup, useFilterNames, type FilterNames } from "../data/filter-names";
import { useT, type Key } from "../i18n";
import {
  BROWSE_SORTS,
  LIST_KEYS,
  NO_FILTERS,
  applied,
  facetValues,
  groupValues,
  offeredKinds,
  quickFilters,
  readUrl,
  removeApplied,
  toRpc,
  toggleIn,
  toggleValue,
  writeUrl,
  type BrowseSort,
  type Filters,
  type Group,
  type Value,
} from "../lib/browse";
import { priceRangeLabel } from "../lib/category-browse";
import { nameHas } from "../lib/search-match";
import { hasPriceRange, parsePriceInput, type PriceRange } from "../lib/search-sort";
import { DealCard } from "./DealCard";
import { LoadMore } from "./LoadMore";
import { MarketCard } from "./MarketCard";
import { ErrorState, SkeletonGrid } from "./States";
import { StoreLogo } from "./StoreLogo";

export type Shelf = {
  query: string;
  filters: Filters;
  sort: BrowseSort;
  /** Groups the page itself has fixed ("Elektronika" on its own page). */
  fixed: Group[];
  set: (f: Filters) => void;
  setSort: (s: BrowseSort) => void;
  /** The address with other choices, for links. */
  hrefWith: (f: Filters) => string;
  browse: Browsed;
};

const NONE: { cat?: string; store?: string } = {};

/** The list a page shows, from its address and what the page itself is about. */
export function useShelf({ query = "", fixed = NONE, sort: own = "best" }: { query?: string; fixed?: { cat?: string; store?: string }; sort?: BrowseSort } = {}): Shelf {
  const [params, setParams] = useSearchParams();
  const url = readUrl(params);
  const filters: Filters = { ...url.filters, ...(fixed.cat ? { cat: [fixed.cat] } : {}), ...(fixed.store ? { store: [fixed.store] } : {}) };
  const sort = url.sort ?? own;
  const browse = useBrowse({ query, filters, sort });
  const written = (f: Filters, s: BrowseSort) => writeUrl(params, { ...f, ...(fixed.cat ? { cat: [] } : {}), ...(fixed.store ? { store: [] } : {}) }, s === own ? null : s);
  const go = (f: Filters, s: BrowseSort) => setParams(written(f, s), { replace: true, preventScrollReset: true });
  return {
    query,
    filters,
    sort,
    fixed: [...(fixed.cat ? (["cat"] as const) : []), ...(fixed.store ? (["store"] as const) : [])],
    set: (f) => go(f, sort),
    setSort: (s) => go(filters, s),
    hrefWith: (f) => `?${written(f, sort)}`,
    browse,
  };
}

const COLOURS: Record<string, string> = {
  qara: "#1B1B1F", ag: "#FFFFFF", boz: "#9AA0A6", gumusu: "#C9CDD2", qizili: "#D4AF37", goy: "#2F6FDE", yasil: "#2E9E5B", qirmizi: "#D7263D",
  cehrayi: "#F28DB2", benovseyi: "#7B4FC9", narinci: "#F07F13", sari: "#F5C518", qehveyi: "#7A4B2A", bej: "#E4D3B4", seffaf: "#F3F6F8",
};

/** Values in sight before "Daha n"; an opened list this long gets a search box. */
const FIRST = 6;
const SEARCH_FROM = 9;

/** One group: its name, what is chosen in it while it is closed, its values when it is open. */
function Group({ name, title, chosen = "", startOpen, children }: { name: string; title: string; chosen?: string; startOpen: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(startOpen);
  const id = useId();
  return (
    <section className="filter-group" data-group={name}>
      <h3>
        <button type="button" className="filter-head" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
          <span>
            {title}
            {!open && chosen && <small>{chosen}</small>}
          </span>
          <ChevronDown aria-hidden="true" />
        </button>
      </h3>
      {open && (
        <div id={id} className="filter-body">
          {children}
        </div>
      )}
    </section>
  );
}

function Tick({ checked, onChange, children, count }: { checked: boolean; onChange: () => void; children: ReactNode; count?: string }) {
  return (
    <label className="check-row">
      <Checkbox.Root className="check" checked={checked} onCheckedChange={onChange}>
        <Checkbox.Indicator>
          <Check aria-hidden="true" />
        </Checkbox.Indicator>
      </Checkbox.Root>
      {children}
      {count != null && <span className="check-count num">{count}</span>}
    </label>
  );
}

function ValueList({ group, values, chosen, names, onToggle }: { group: Group; values: Value[]; chosen: string[]; names: FilterNames; onToggle: (v: string) => void }) {
  const { t, num } = useT();
  const [all, setAll] = useState(false);
  const [query, setQuery] = useState("");
  // What was chosen when the list came up stands first; a tick moves nothing.
  const [first] = useState(chosen);
  const named = values.map((x) => ({ ...x, name: names.valueName(group, x.v) })).filter((x) => x.name !== "");
  const sorted = [...named.filter((x) => first.includes(x.v)), ...named.filter((x) => !first.includes(x.v))];
  const more = sorted.length > FIRST + 1;
  const shown = all ? sorted.filter((x) => !query.trim() || nameHas(x.name, query)) : more ? sorted.filter((x, i) => i < FIRST || chosen.includes(x.v)) : sorted;
  return (
    <>
      {all && sorted.length >= SEARCH_FROM && (
        <div className="filter-search">
          <Search aria-hidden="true" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("b.searchValues")} aria-label={`${names.groupName(group)}: ${t("b.searchValues")}`} />
        </div>
      )}
      <div className={all ? "check-list open" : "check-list"}>
        {shown.map((x) => (
          <Tick key={x.v} checked={chosen.includes(x.v)} onChange={() => onToggle(x.v)} count={num(x.n)}>
            {group === "attr:reng" && COLOURS[x.v] && <span className="colour" style={{ background: COLOURS[x.v] }} />}
            {group === "store" && <StoreLogo name={x.name} url={names.storeLogo(x.v)} size={22} />}
            <span className="check-label">{x.name}</span>
          </Tick>
        ))}
        {shown.length === 0 && <p className="filter-hint">{t("b.noValues")}</p>}
      </div>
      {more && (
        <button type="button" className="text-btn" onClick={() => (setAll((v) => !v), setQuery(""))}>
          {all ? t("f.less") : t("b.more", { n: num(sorted.length - shown.length) })}
        </button>
      )}
    </>
  );
}

function PriceGroup({ range, bands, onRange }: { range: PriceRange; bands: { min: number | null; max: number | null; n: number }[]; onRange: (r: PriceRange) => void }) {
  const { t, num } = useT();
  const text = (n?: number) => (n != null ? String(n) : "");
  const [min, setMin] = useState(text(range.min));
  const [max, setMax] = useState(text(range.max));
  // A band or "Təmizlə" changes the boxes too.
  useEffect(() => {
    setMin(text(range.min));
    setMax(text(range.max));
  }, [range.min, range.max]);
  const apply = () => {
    const next = { min: parsePriceInput(min), max: parsePriceInput(max) };
    if (next.min !== range.min || next.max !== range.max) onRange(next);
  };
  return (
    <>
      <form
        className="price-row"
        onSubmit={(e) => {
          e.preventDefault();
          apply();
        }}
      >
        <input className="filter-input num" inputMode="decimal" placeholder={t("f.min")} aria-label={t("f.minAria")} value={min} onChange={(e) => setMin(e.target.value)} onBlur={apply} />
        <span aria-hidden="true">–</span>
        <input className="filter-input num" inputMode="decimal" placeholder={t("f.max")} aria-label={t("f.maxAria")} value={max} onChange={(e) => setMax(e.target.value)} onBlur={apply} />
        <button type="submit" className="sr-only">
          {t("search.button")}
        </button>
      </form>
      <div className="check-list">
        {bands.map((b) => {
          const band = { min: b.min ?? undefined, max: b.max ?? undefined };
          const on = hasPriceRange(range) && range.min === band.min && range.max === band.max;
          return (
            <Tick key={priceRangeLabel(band)} checked={on} onChange={() => onRange(on ? {} : band)} count={num(b.n)}>
              <span className="check-label num">{priceRangeLabel(band)}</span>
            </Tick>
          );
        })}
      </div>
      {hasPriceRange(range) && <p className="filter-hint">{t("f.priceHint")}</p>}
    </>
  );
}

/** Groups open at first beside the list; the rest, and all of them on a phone, open with a tap. */
const OPEN_FIRST = 4;

function FilterPanel({ shelf, names, closed = false }: { shelf: Shelf; names: FilterNames; closed?: boolean }) {
  const { t, num } = useT();
  const { filters: f, set } = shelf;
  const { facets } = shelf.browse;
  const values = (g: Group) => (facets ? facetValues(facets, g) : []);
  const groups = [...LIST_KEYS.slice(0, 4), ...(facets?.attrs ?? []).map((a): Group => `attr:${a.k}`), "store" as const].filter(
    // One value is nothing to choose from, unless it is chosen.
    (g) => !shelf.fixed.includes(g) && knowsGroup(g) && (values(g).length > 1 || groupValues(f, g).length > 0),
  );
  return (
    <div className="filters">
      {groups.map((g, i) => (
        <Group key={g} name={g} title={names.groupName(g)} startOpen={!closed && (i < OPEN_FIRST || g === "store")} chosen={groupValues(f, g).map((v) => names.valueName(g, v)).filter(Boolean).join(", ")}>
          <ValueList group={g} values={values(g)} chosen={groupValues(f, g)} names={names} onToggle={(v) => set(toggleIn(f, g, v))} />
        </Group>
      ))}
      <Group name="price" title={t("f.price")} startOpen={!closed} chosen={hasPriceRange(f.price) ? priceRangeLabel(f.price) : ""}>
        <PriceGroup range={f.price} bands={facets?.price ?? []} onRange={(price) => set({ ...f, price })} />
      </Group>
      {((facets?.pct.length ?? 0) > 0 || f.pct > 0) && (
        <Group name="pct" title={t("b.group.pct")} startOpen>
          <div className="chip-set">
            {(facets?.pct ?? []).map((x) => (
              <button key={x.v} type="button" aria-pressed={f.pct === x.v} aria-label={t("b.pctFrom", { pct: x.v })} className="chip" onClick={() => set({ ...f, pct: f.pct === x.v ? 0 : x.v })}>
                {x.v}%+ <span className="num">{num(x.n)}</span>
              </button>
            ))}
          </div>
        </Group>
      )}
      {((facets?.days.length ?? 0) > 0 || f.days > 0) && (
        <Group name="days" title={t("b.group.days")} startOpen={closed} chosen={f.days > 0 ? names.daysName(f.days) : ""}>
          <div className="chip-set">
            {(facets?.days ?? []).map((x) => (
              <button key={x.v} type="button" aria-pressed={f.days === x.v} className="chip" onClick={() => set({ ...f, days: f.days === x.v ? 0 : x.v })}>
                {names.daysName(x.v)} <span className="num">{num(x.n)}</span>
              </button>
            ))}
          </div>
        </Group>
      )}
      {(["drop", "cheapest"] as const).map(
        (g) =>
          ((facets?.[g] ?? 0) > 0 || f[g]) && (
            <div key={g} className="filter-group filter-single">
              <Tick checked={f[g]} onChange={() => set({ ...f, [g]: !f[g] })} count={num(facets?.[g] ?? 0)}>
                <span className="check-label">
                  <b>{t(`b.group.${g}`)}</b>
                  <small>{t(`b.${g}Note`)}</small>
                </span>
              </Tick>
            </div>
          ),
      )}
    </div>
  );
}

const QUICK_ICON = { drop: TrendingDown, cheapest: Trophy, pct: BadgePercent, days: Sparkles };

type Props = {
  shelf: Shelf;
  /** Chosen groups the page's own title and path already tell. */
  hidden?: Group[];
  /** Offer the kinds found ("Smartfonlar", "Telefon qabları") over the list. */
  kinds?: boolean;
  /** Over the count: a corrected word, a note. */
  notice?: ReactNode;
  /** Said when the page has nothing at all, filters aside. */
  empty: ReactNode;
};

export function Browse({ shelf, hidden = [], kinds = false, notice, empty }: Props) {
  const { browse, filters: f, sort } = shelf;
  const { t, num } = useT();
  const names = useFilterNames(browse.facets);
  const [sheet, setSheet] = useState(false);
  const main = useRef<HTMLDivElement>(null);
  const chosen = applied(f).filter((a) => !shelf.fixed.includes(a.group));
  const told = chosen.filter((a) => !hidden.includes(a.group));
  const reset = () => shelf.set({ ...NO_FILTERS, ...Object.fromEntries(shelf.fixed.map((g) => [g, f[g as "cat"]])) });
  const offered = kinds ? offeredKinds(f, browse.facets) : [];
  const quick = quickFilters(f, browse.facets, browse.total);

  // Another choice is another list: it is read from its top.
  const key = useMemo(() => JSON.stringify([toRpc(f), sort, shelf.query]), [f, sort, shelf.query]);
  const seen = useRef(key);
  useEffect(() => {
    if (seen.current === key) return;
    seen.current = key;
    if (main.current && main.current.getBoundingClientRect().top < 0) main.current.scrollIntoView({ block: "start" });
  }, [key]);

  const ready = browse.state === "ready";
  const stores = browse.facets && !shelf.fixed.includes("store") && f.store.length === 0 ? browse.facets.store.length : 0;
  return (
    <div className="browse">
      <aside className="browse-side" aria-label={t("f.title")}>
        <div className="side-head">
          <h2>{t("f.title")}</h2>
          {chosen.length > 0 && (
            <button type="button" className="text-btn" onClick={reset}>
              {t("f.clear")}
            </button>
          )}
        </div>
        {ready ? <FilterPanel shelf={shelf} names={names} /> : <div className="skel" style={{ height: 420, borderRadius: 18 }} />}
      </aside>
      <div className="browse-main" ref={main}>
        <div className="browse-bar">
          <p className="result-count" aria-live="polite">
            {!ready ? t("f.loading") : stores > 1 ? t("b.countStores", { count: num(browse.total), stores }) : t("b.count", { count: num(browse.total) })}
          </p>
          <Dialog.Root open={sheet} onOpenChange={setSheet}>
            <Dialog.Trigger className="btn btn-dark filters-btn">
              <SlidersHorizontal aria-hidden="true" />
              {t("f.title")}
              {chosen.length > 0 && <span className="filters-count num">{chosen.length}</span>}
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="overlay" />
              <Dialog.Content className="sheet filter-sheet" aria-describedby={undefined}>
                <div className="side-head">
                  <Dialog.Title asChild>
                    <h2>{t("f.title")}</h2>
                  </Dialog.Title>
                  <Dialog.Close className="icon-btn" aria-label={t("close")}>
                    <X aria-hidden="true" />
                  </Dialog.Close>
                </div>
                {ready && <FilterPanel shelf={shelf} names={names} closed />}
                <div className="sheet-foot">
                  {chosen.length > 0 && (
                    <button type="button" className="btn btn-ghost" onClick={reset}>
                      {t("f.clear")}
                    </button>
                  )}
                  <Dialog.Close className="btn btn-primary btn-block" aria-busy={browse.updating}>
                    {browse.total > 0 ? t("b.show", { count: num(browse.total) }) : ready && !browse.updating ? t("b.showNone") : t("b.showSoon")}
                  </Dialog.Close>
                </div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
          <label className="sort">
            <span>{t("f.sort")}</span>
            <select value={sort} onChange={(e) => shelf.setSort(e.target.value as BrowseSort)}>
              {BROWSE_SORTS.map((s) => (
                <option key={s} value={s}>
                  {t(`b.sort.${s}` as Key)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {(told.length > 0 || offered.length > 0 || quick.length > 0) && (
          <div className="sub-chips applied" role="group" aria-label={t("b.chosen")}>
            {told.map((a) => {
              const name = names.appliedName(a, f);
              return (
                <button key={`${a.group}:${a.value ?? ""}`} type="button" className="chip on" aria-label={t("b.remove", { name })} onClick={() => shelf.set(removeApplied(f, a))}>
                  {name || "…"}
                  <X aria-hidden="true" />
                </button>
              );
            })}
            {offered.map((x) => (
              <button key={x.v} type="button" className="chip kind" onClick={() => shelf.set(toggleValue(f, "type", x.v))}>
                {x.l} <span className="num">{num(x.n)}</span>
              </button>
            ))}
            {/* What most people look for in a list of deals, one tap away. */}
            {quick.map((q) => {
              const Icon = QUICK_ICON[q.group];
              return (
                <button key={q.group} type="button" className="chip kind quick" data-quick={q.group} onClick={() => shelf.set(q.filters)}>
                  <Icon aria-hidden="true" />
                  {q.group === "days" ? t("b.quickNew") : names.appliedName({ group: q.group }, q.filters)} <span className="num">{num(q.n)}</span>
                </button>
              );
            })}
          </div>
        )}
        {notice}
        {browse.state === "failed" ? (
          <ErrorState onRetry={browse.retry} compact />
        ) : !ready ? (
          <SkeletonGrid count={12} />
        ) : browse.items.length === 0 ? (
          chosen.length > 0 ? (
            <div className="state compact">
              <h3>{t("b.emptyTitle")}</h3>
              <p>{t("b.emptyBody")}</p>
              <button type="button" className="btn btn-dark" onClick={reset}>
                {t("f.clearAll")}
              </button>
            </div>
          ) : (
            empty
          )
        ) : (
          <>
            <ul className={browse.updating ? "deal-grid updating" : "deal-grid"} aria-busy={browse.updating} style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {browse.items.map((i, at) => (
                <li key={i.id}>{i.deal ? <DealCard deal={i.deal} eager={at < 4} /> : <MarketCard item={i.market} store={i.store} eager={at < 4} />}</li>
              ))}
            </ul>
            {browse.hasNext && <LoadMore busy={browse.isFetchingNext || browse.updating} onMore={browse.fetchNext} />}
          </>
        )}
      </div>
    </div>
  );
}
