import { DropdownMenu } from "radix-ui";
import { Bookmark, ChevronDown, LayoutGrid, Store, UserRound } from "lucide-react";
import { Link, NavLink, useLocation, useMatch, useNavigate } from "react-router";
import { useCategories, useCategoryCounts } from "../data/queries";
import { categoryArt } from "../lib/categories";
import { LANGS, LANG_KEY, switchLang, usePaths, useT, type Lang } from "../i18n";
import { store } from "../lib/storage";
import { SearchBox } from "./SearchBox";
import type { ReactNode } from "react";

const LANG_NAMES: Record<Lang, string> = { az: "Azərbaycanca", ru: "Русский", en: "English" };

/** AZ · RU · EN: the same page in another language; the choice is remembered. */
function LangSwitch() {
  const { lang, t } = useT();
  const { pathname, search } = useLocation();
  return (
    <div className="lang-switch" role="group" aria-label={t("lang.label")}>
      {LANGS.map((l) => (
        <Link
          key={l}
          to={switchLang(pathname, l) + search}
          lang={l}
          hrefLang={l}
          aria-label={LANG_NAMES[l]}
          aria-current={l === lang ? "true" : undefined}
          className={l === lang ? "on" : undefined}
          onClick={() => {
            store(LANG_KEY, l);
          }}
        >
          {l.toUpperCase()}
        </Link>
      ))}
    </div>
  );
}

/** The same choice behind one button: three buttons did not fit on a phone (audit A6-01). */
function LangMenu() {
  const { lang, t } = useT();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger className="nav-item lang-menu" aria-label={t("lang.label")}>
        {lang.toUpperCase()}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="menu menu-narrow" align="end" sideOffset={10} collisionPadding={12}>
          {LANGS.map((l) => (
            <DropdownMenu.Item
              key={l}
              className="menu-item"
              lang={l}
              onSelect={() => {
                store(LANG_KEY, l);
                navigate(switchLang(pathname, l) + search);
              }}
            >
              {LANG_NAMES[l]}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function CategoriesMenu() {
  const navigate = useNavigate();
  const paths = usePaths();
  const { t } = useT();
  const { data: categories } = useCategories();
  const counts = useCategoryCounts();
  const list = (categories ?? []).filter((c) => !counts || (counts.get(c.slug) ?? 0) > 0);
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger className="nav-item" aria-label={t("nav.categories")}>
        <LayoutGrid aria-hidden="true" />
        <span className="label">{t("nav.categories")}</span>
        <ChevronDown className="chevron" aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="menu" align="end" sideOffset={10} collisionPadding={12}>
          {list.map((c) => {
            const art = categoryArt(c.icon);
            return (
              <DropdownMenu.Item key={c.slug} className="menu-item" onSelect={() => navigate(paths.category(c.slug))}>
                {art ? <img src={art} alt="" width={36} height={36} loading="lazy" /> : <span className="ph" />}
                <span>
                  {c.name}
                  {counts && <small className="num">{t("count.deals", { n: counts.get(c.slug) ?? 0 })}</small>}
                </span>
              </DropdownMenu.Item>
            );
          })}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

/** Fixed top bar: logo, search, categories, stores, saved, account. `account` comes from the auth layer. */
export function Header({ account, savedCount }: { account?: ReactNode; savedCount?: number }) {
  // The home page has its own big search box; on phones a second one in the bar would repeat it.
  const paths = usePaths();
  const { t } = useT();
  const onHome = useMatch(paths.home) != null;
  return (
    <header className="site-header">
      <div className="shell">
        <Link className="brand" to={paths.home} aria-label={t("nav.homeAria")}>
          <img src="/assets/icon.png" alt="" width={34} height={34} />
          <span className="brand-name">Dropy.az</span>
        </Link>
        <SearchBox id="header-search" />
        <nav className="main-nav" aria-label={t("nav.mainMenu")}>
          <CategoriesMenu />
          <NavLink className={({ isActive }) => (isActive ? "nav-item active" : "nav-item")} to={paths.stores} aria-label={t("nav.stores")}>
            <Store aria-hidden="true" />
            <span className="label">{t("nav.stores")}</span>
          </NavLink>
          <NavLink className={({ isActive }) => (isActive ? "nav-item active" : "nav-item")} to={paths.saved} aria-label={savedCount ? t("nav.savedCount", { n: savedCount }) : t("nav.saved")}>
            <Bookmark aria-hidden="true" />
            <span className="label">{t("nav.saved")}</span>
            {savedCount ? <span className="nav-count num">{savedCount}</span> : null}
          </NavLink>
          {account ?? (
            <NavLink className="nav-item" to={paths.profile}>
              <UserRound aria-hidden="true" />
              <span className="label">{t("nav.login")}</span>
            </NavLink>
          )}
          <LangSwitch />
          <LangMenu />
        </nav>
      </div>
      {!onHome && (
        <div className="header-mobile-search">
          <SearchBox id="header-search-mobile" />
        </div>
      )}
    </header>
  );
}
