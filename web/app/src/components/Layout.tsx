import { useEffect } from "react";
import { Outlet, ScrollRestoration, useLocation, useNavigate } from "react-router";
import { LANG_KEY, preferredLang, switchLang, useT } from "../i18n";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { useAccount } from "./Account";
import { AccountMenu } from "./AccountMenu";
import { AuthModal } from "./AuthModal";
import { readStored } from "../lib/storage";
import { usage } from "../lib/usage";

// Only the first page of a visit may move to the saved language: after that
// the address (and the language switch) decides.
let firstPage = true;

export function Layout() {
  const { favorites } = useAccount();
  const { t, lang } = useT();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!firstPage) return;
    firstPage = false;
    const stored = readStored(LANG_KEY);
    // A link to a /ru or /en page wins; the bare (Azerbaijani) address follows the saved choice.
    if (lang !== "az") return;
    const want = preferredLang(stored, navigator.languages ?? [navigator.language]);
    if (want && want !== "az") navigate(switchLang(location.pathname, want) + location.search + location.hash, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => usage.visit(), []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  return (
    <>
      <a className="skip" href="#main">
        {t("skip")}
      </a>
      <Header account={<AccountMenu />} savedCount={favorites.length} />
      <main id="main" className="page">
        <Outlet />
      </main>
      <Footer />
      <AuthModal />
      {/* Every page a tab opens first has the key "default": without getKey a
          deep link opened later in the tab took the last page's scroll. */}
      <ScrollRestoration getKey={(l) => (l.key === "default" ? l.pathname + l.search : l.key)} />
    </>
  );
}
