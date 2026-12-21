import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { Crumbs } from "../components/Crumbs";
import { ErrorState } from "../components/States";
import { StoreLogo } from "../components/StoreLogo";
import { useCategories, useFeed, useStores } from "../data/queries";
import { usePaths, useT } from "../i18n";
import { usePageTitle } from "../lib/use-page-title";

const AZ = "ABCÇDEƏFGĞHXIİJKQLMNOÖPRSŞTUÜVYZ";

function firstLetter(name: string): string {
  const ch = name.trim().charAt(0).toLocaleUpperCase("az");
  return AZ.includes(ch) && ch ? ch : "#";
}

export function StoresPage() {
  const paths = usePaths();
  const { t } = useT();
  usePageTitle(t("nav.stores"));
  const stores = useStores();
  const feed = useFeed();
  const { data: categories } = useCategories();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const [activeOnly, setActiveOnly] = useState(true);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of feed.data ?? []) m.set(c.storeSlug, (m.get(c.storeSlug) ?? 0) + 1);
    return m;
  }, [feed.data]);

  const groups = useMemo(() => {
    const needle = q.trim().toLocaleLowerCase("az");
    const list = (stores.data ?? [])
      .filter((s) => !needle || s.name.toLocaleLowerCase("az").includes(needle))
      .filter((s) => !cat || s.categorySlug === cat)
      .filter((s) => !activeOnly || !feed.data || (counts.get(s.slug) ?? 0) > 0)
      .sort((a, b) => a.name.localeCompare(b.name, "az"));
    const by = new Map<string, typeof list>();
    for (const s of list) {
      const k = firstLetter(s.name);
      by.set(k, [...(by.get(k) ?? []), s]);
    }
    return [...by.entries()].sort(([a], [b]) => (a === "#" ? 1 : b === "#" ? -1 : AZ.indexOf(a) - AZ.indexOf(b)));
  }, [stores.data, q, cat, activeOnly, counts, feed.data]);

  const usedCats = useMemo(() => new Set((stores.data ?? []).map((s) => s.categorySlug)), [stores.data]);

  return (
    <div className="shell">
      <header className="page-head">
        <Crumbs items={[{ to: paths.home, label: t("nav.home") }, { label: t("nav.stores") }]} />
        <div className="page-title">
          <h1>{t("nav.stores")}</h1>
        </div>
        <div className="dir-tools">
          <div className="search-field">
            <Search aria-hidden="true" />
            <input type="search" placeholder={t("f.storePlaceholder")} aria-label={t("f.storeSearch")} value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <label className="check-row" style={{ cursor: "pointer" }}>
            <input type="checkbox" checked={activeOnly} onChange={(e) => setActiveOnly(e.target.checked)} />
            {t("stores.activeOnly")}
          </label>
        </div>
        <div className="sub-chips" role="radiogroup" aria-label={t("f.category")}>
          <button type="button" role="radio" aria-checked={!cat} className={!cat ? "chip on" : "chip"} onClick={() => setCat(null)}>
            {t("f.all")}
          </button>
          {(categories ?? [])
            .filter((c) => usedCats.has(c.slug))
            .map((c) => (
              <button key={c.slug} type="button" role="radio" aria-checked={cat === c.slug} className={cat === c.slug ? "chip on" : "chip"} onClick={() => setCat(c.slug)}>
                {c.name}
              </button>
            ))}
        </div>
        {groups.length > 1 && (
          <nav className="letters" aria-label={t("stores.letters")}>
            {groups.map(([letter]) => (
              <a key={letter} href={`#herf-${letter}`}>
                {letter}
              </a>
            ))}
          </nav>
        )}
      </header>
      {stores.isError ? (
        <ErrorState title={t("stores.loadError")} onRetry={() => stores.refetch()} />
      ) : !stores.data ? (
        <div className="store-cards">{Array.from({ length: 12 }, (_, i) => <div key={i} className="skel" style={{ height: 66, borderRadius: 14 }} />)}</div>
      ) : groups.length === 0 ? (
        <div className="state compact">
          <h3>{t("stores.none")}</h3>
          <p>{t("stores.noneText")}</p>
        </div>
      ) : (
        <div className="store-dir">
          {groups.map(([letter, list]) => (
            <section key={letter} aria-labelledby={`herf-${letter}`}>
              <h2 id={`herf-${letter}`}>{letter}</h2>
              <ul className="store-cards">
                {list.map((s) => {
                  const n = counts.get(s.slug) ?? 0;
                  return (
                    <li key={s.slug}>
                      <Link className="store-card" to={paths.store(s.slug)}>
                        <StoreLogo name={s.name} url={s.logoUrl} size={44} />
                        <span>
                          <b>{s.name}</b>
                          <small className="num">{n > 0 ? t("count.active", { n }) : t("count.noDeals")}</small>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
