import { Link } from "react-router";
import { useCategories } from "../data/queries";
import { LEGAL_URL, SUPPORT_URL } from "../lib/links";
import { usePaths, useT } from "../i18n";
import { StoreBadges } from "./StoreBadges";

export function Footer() {
  const { data: categories } = useCategories();
  const paths = usePaths();
  const { t } = useT();
  return (
    <footer className="site-footer">
      <div className="shell">
        <div className="footer-grid">
          <div className="footer-about">
            <Link className="brand" to={paths.home}>
              <img src="/assets/icon.png" alt="" width={34} height={34} loading="lazy" />
              Dropy.az
            </Link>
            <p>{t("footer.about")}</p>
            <div className="stores">
              <StoreBadges dark />
            </div>
          </div>
          <nav aria-labelledby="f-cats">
            <h3 id="f-cats">{t("nav.categories")}</h3>
            <ul>
              {(categories ?? []).slice(0, 7).map((c) => (
                <li key={c.slug}>
                  <Link to={paths.category(c.slug)}>{c.name}</Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-labelledby="f-site">
            <h3 id="f-site">Dropy.az</h3>
            <ul>
              <li><a href="/haqqimizda/">{t("footer.aboutUs")}</a></li>
              <li><Link to={paths.stores}>{t("nav.stores")}</Link></li>
              <li><Link to={paths.compareList()}>{t("compare.title")}</Link></li>
              <li><a href="/endirimler/">{t("footer.allList")}</a></li>
              <li><a href="/yukle/">{t("app.download")}</a></li>
              <li><a href="https://www.instagram.com/dropy.az/" target="_blank" rel="noopener">Instagram</a></li>
              <li><a href="https://www.tiktok.com/@dropy.az" target="_blank" rel="noopener">TikTok</a></li>
              <li><a href="https://www.youtube.com/@dropyaz" target="_blank" rel="noopener">YouTube</a></li>
            </ul>
          </nav>
          <nav aria-labelledby="f-help">
            <h3 id="f-help">{t("footer.help")}</h3>
            <ul>
              <li><a href={SUPPORT_URL}>{t("footer.support")}</a></li>
              <li><a href="mailto:support@dropy.az">support@dropy.az</a></li>
              <li><a href={LEGAL_URL}>{t("footer.privacy")}</a></li>
              <li><a href={LEGAL_URL}>{t("footer.terms")}</a></li>
            </ul>
          </nav>
        </div>
        <div className="footer-base">
          <span>© 2026 «OMNİ GATE» MMC</span>
          <span>{t("footer.note")}</span>
        </div>
      </div>
    </footer>
  );
}
