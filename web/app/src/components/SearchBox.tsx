import { ChevronRight, History, LayoutGrid, Search, Store as StoreIcon, Tag, TrendingUp, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { useMostViewed, usePopularSearches, useSuggest } from "../data/browse-queries";
import { useCategories, useSubcategories } from "../data/queries";
import { usePaths, useT, type Key } from "../i18n";
import { hintLabel, shelfQuery, splitTyped, type Hint, type HintItem } from "../lib/browse";
import { formatPrice } from "../lib/format-price";
import { thumbUrl } from "../lib/image-url";
import { addRecent } from "../lib/recent-searches";
import { readStored, store } from "../lib/storage";
import { StoreLogo } from "./StoreLogo";

const RECENT = "dropy-recent-searches";

function readRecent(): string[] {
  try {
    const list = JSON.parse(readStored(RECENT) ?? "[]") as unknown;
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}
const keepRecent = (list: string[]) => store(RECENT, JSON.stringify(list));
/** Keeps the words for the next time the empty box is opened. */
export const rememberSearch = (words: string) => keepRecent(addRecent(readRecent(), words));

type Row = { key: string; to: string; label: string; words?: string; node: ReactNode };
/** How many lines of each kind the empty box offers. */
const RECENT_ROWS = 5;
const WORD_ROWS = 5;
const VIEWED_ROWS = 4;

type Props = { size?: "header" | "hero"; autoFocus?: boolean; id: string };

/**
 * The search field with what the big shops offer under it: before anything is
 * typed the words of before, what others look for and open, then with every letter
 * kinds of things, sections, brands, stores and products. Enter opens
 * /axtaris?q=… or the line the arrows stand on.
 */
export function SearchBox({ size = "header", autoFocus, id }: Props) {
  const navigate = useNavigate();
  const paths = usePaths();
  const { t } = useT();
  const [params] = useSearchParams();
  const current = params.get("q") ?? "";
  const [value, setValue] = useState(current);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const [recent, setRecent] = useState<string[]>([]);
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => setValue(current), [current]);

  const typed = value.trim();
  const typing = typed.length >= 2;
  const suggestion = useSuggest(open && typing ? typed : "");
  const { data: categories } = useCategories();
  const { data: subcategories } = useSubcategories();
  const popular = usePopularSearches().data ?? [];
  const viewed = useMostViewed(open && !typing).slice(0, VIEWED_ROWS);
  const cat = (slug?: string) => categories?.find((c) => c.slug === slug)?.name;
  const sub = (slug?: string) => subcategories?.find((s) => s.slug === slug)?.name;

  const wordRow = (words: string, icon: ReactNode, key: string): Row => ({
    key,
    to: paths.search(words),
    label: words,
    words,
    node: (
      <>
        <span className="hint-icon">{icon}</span>
        <span className="hint-text">{words}</span>
      </>
    ),
  });

  const hintRow = (h: Hint): Row[] => {
    const own = h.t === "cat" ? cat(h.v) : h.t === "sub" ? sub(h.v) : h.l;
    // A shelf the site has no name for yet is not offered.
    if (!own) return [];
    const label = hintLabel(h, own);
    const place = h.t === "type" ? (sub(h.sub) ?? cat(h.cat)) : h.t === "sub" ? cat(h.cat) : undefined;
    const kind = t(`suggest.${h.t}` as Key);
    const to =
      h.t === "brand" ? paths.search(label)
      : h.t === "store" ? paths.store(h.v)
      : h.t === "cat" ? paths.category(h.v)
      : paths.category(h.cat ?? "") + shelfQuery(h.t === "sub" ? { sub: h.v, brand: h.brand } : { sub: h.sub, type: h.v, brand: h.brand });
    const Icon = h.t === "brand" ? Tag : h.t === "store" ? StoreIcon : LayoutGrid;
    return [
      {
        key: `${h.t}:${h.v}:${h.brand ?? ""}`,
        to,
        label: `${label}, ${kind}`,
        words: h.t === "store" ? undefined : label,
        node: (
          <>
            {h.t === "store" ? (
              <StoreLogo name={label} url={h.logo} size={36} />
            ) : (
              <span className="hint-icon">
                <Icon aria-hidden="true" />
              </span>
            )}
            <span className="hint-text">
              <span className="offered">
                {splitTyped(label, typed).map((p, i) => (p.typed ? <span key={i}>{p.text}</span> : <b key={i}>{p.text}</b>))}
              </span>
              <small>{place && place !== own ? `${kind} · ${place}` : kind}</small>
            </span>
          </>
        ),
      },
    ];
  };

  const itemRow = (i: HintItem, words?: string): Row => ({
    key: i.id,
    to: i.market ? paths.product(`deal:${i.id}`) : paths.deal(i.id),
    label: i.title,
    words,
    node: (
      <>
        <span className="hint-photo">{i.image_url && <img src={thumbUrl(i.image_url, "logo")} alt="" width={48} height={48} loading="lazy" decoding="async" />}</span>
        <span className="hint-text">
          <span className="offered">{i.title}</span>
          <small className="hint-price num">
            {i.price != null && <b>{formatPrice(i.price)}</b>}
            {i.old_price != null && i.old_price !== i.price && <s>{formatPrice(i.old_price)}</s>}
            <span>{i.store}</span>
          </small>
        </span>
      </>
    ),
  });

  const others = popular.filter((w) => !recent.some((r) => r.toLocaleLowerCase("az") === w.toLocaleLowerCase("az"))).slice(0, WORD_ROWS);
  const rows: Row[] = typing
    ? [
        {
          key: "all",
          to: paths.search(typed),
          label: t("suggest.all", { query: typed }),
          words: typed,
          node: (
            <>
              <span className="hint-icon main">
                <Search aria-hidden="true" />
              </span>
              <span className="hint-text">
                <b>{t("suggest.all", { query: typed })}</b>
              </span>
              <ChevronRight className="go" aria-hidden="true" />
            </>
          ),
        },
        ...suggestion.hints.flatMap(hintRow),
        ...suggestion.items.map((i) => itemRow(i, typed)),
      ]
    : [
        ...recent.map((w) => wordRow(w, <History aria-hidden="true" />, `r:${w}`)),
        ...others.map((w) => wordRow(w, <TrendingUp aria-hidden="true" />, `p:${w}`)),
        ...viewed.map((i) => itemRow(i)),
      ];
  const shown = open && rows.length > 0;
  const active = shown && at >= 0 && at < rows.length ? at : -1;

  const show = () => {
    setRecent(readRecent().slice(0, RECENT_ROWS));
    setOpen(true);
    setAt(-1);
  };
  const leave = () => {
    setOpen(false);
    setAt(-1);
    input.current?.blur();
  };
  const go = (row: Row) => {
    if (row.words) rememberSearch(row.words);
    leave();
    // The words stay in the box only on the page of their results.
    setValue(row.key === "all" || row.to === paths.search(row.words) ? (row.words ?? "") : current);
    navigate(row.to);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (active >= 0) return go(rows[active]!);
    if (typed) rememberSearch(typed);
    leave();
    navigate(paths.search(typed || undefined));
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape" && open) {
      e.preventDefault();
      setOpen(false);
    } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && rows.length > 0) {
      e.preventDefault();
      if (!open) return show();
      const n = rows.length + 1;
      setAt((v) => ((v + 1 + (e.key === "ArrowDown" ? 1 : -1) + n) % n) - 1);
    }
  };
  useEffect(() => {
    if (active >= 0) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, listId]);

  const forget = (words?: string) => {
    const left = words ? readRecent().filter((w) => w !== words) : [];
    keepRecent(left);
    setRecent(left.slice(0, RECENT_ROWS));
  };

  const title = (at: number) => {
    if (typing) return at === 1 + suggestion.hints.length && suggestion.items.length > 0 ? t("suggest.products") : null;
    if (at === 0 && recent.length > 0) return t("suggest.recent");
    if (at === recent.length && others.length > 0) return t("suggest.popular");
    return at === recent.length + others.length ? t("suggest.viewed") : null;
  };

  return (
    <form
      role="search"
      className={size === "hero" ? "hero-search" : "header-search"}
      onSubmit={submit}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <label className="sr-only" htmlFor={id}>
        {t("search.label")}
      </label>
      <div className="search-field">
        <Search aria-hidden="true" />
        <input
          ref={input}
          id={id}
          type="search"
          role="combobox"
          aria-expanded={shown}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setOpen(true);
            setAt(-1);
          }}
          onFocus={show}
          onClick={() => !open && show()}
          onKeyDown={onKey}
          placeholder={size === "hero" ? t("search.heroPlaceholder") : t("search.placeholder")}
          autoComplete="off"
          enterKeyHint="search"
          autoFocus={autoFocus}
        />
        {value && (
          <button
            type="button"
            className="clear-search"
            aria-label={t("search.clear")}
            onClick={() => {
              setValue("");
              input.current?.focus();
            }}
          >
            <X aria-hidden="true" />
          </button>
        )}
        {size === "hero" && (
          <button type="submit" className="btn btn-primary">
            {t("search.button")}
          </button>
        )}
        {shown && (
          <div className="suggest">
            <ul id={listId} role="listbox" aria-label={t("suggest.label")}>
              {rows.map((row, i) => {
                const head = title(i);
                return (
                  <li key={row.key} role="presentation">
                    {head && (
                      <div className="suggest-head">
                        {head}
                        {!typing && i === 0 && recent.length > 0 && (
                          <button type="button" className="text-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => forget()}>
                            {t("suggest.clear")}
                          </button>
                        )}
                      </div>
                    )}
                    <div className="suggest-line">
                      {/* The press must not take the focus from the box: the list would be gone before the click. */}
                      <div id={`${listId}-${i}`} role="option" aria-selected={i === active} aria-label={row.label} className={i === active ? "suggest-row on" : "suggest-row"} onMouseDown={(e) => e.preventDefault()} onClick={() => go(row)}>
                        {row.node}
                      </div>
                      {!typing && i < recent.length && (
                        <button type="button" className="forget" aria-label={t("suggest.remove", { term: row.label })} onMouseDown={(e) => e.preventDefault()} onClick={() => forget(row.label)}>
                          <X aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </form>
  );
}
