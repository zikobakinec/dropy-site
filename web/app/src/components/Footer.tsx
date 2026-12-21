import { Link } from "react-router";
import { useCategories } from "../data/queries";
import { LEGAL_URL, SUPPORT_URL, paths } from "../lib/links";
import { StoreBadges } from "./StoreBadges";

export function Footer() {
  const { data: categories } = useCategories();
  return (
    <footer className="site-footer">
      <div className="shell">
        <div className="footer-grid">
          <div className="footer-about">
            <Link className="brand" to={paths.home}>
              <img src="/assets/icon.png" alt="" width={34} height={34} loading="lazy" />
              Dropy.az
            </Link>
            <p>Mağazaların öz saytlarındakı və sosial şəbəkələrindəki endirimlər bir yerdə. Qeydiyyatsız baxın, istədiyinizi mağazanın öz səhifəsində alın.</p>
            <div className="stores">
              <StoreBadges dark />
            </div>
          </div>
          <nav aria-labelledby="f-cats">
            <h3 id="f-cats">Kateqoriyalar</h3>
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
              <li><a href="/">Haqqımızda</a></li>
              <li><Link to={paths.stores}>Mağazalar</Link></li>
              <li><a href="/endirimler/">Bütün endirimlər siyahısı</a></li>
              <li><a href="/yukle/">Tətbiqi yükləyin</a></li>
              <li><a href="https://www.instagram.com/dropy.az/" target="_blank" rel="noopener">Instagram</a></li>
              <li><a href="https://www.tiktok.com/@dropy.az" target="_blank" rel="noopener">TikTok</a></li>
              <li><a href="https://www.youtube.com/@dropyaz" target="_blank" rel="noopener">YouTube</a></li>
            </ul>
          </nav>
          <nav aria-labelledby="f-help">
            <h3 id="f-help">Kömək</h3>
            <ul>
              <li><a href={SUPPORT_URL}>Dəstək</a></li>
              <li><a href="mailto:support@dropy.az">support@dropy.az</a></li>
              <li><a href={LEGAL_URL}>Məxfilik siyasəti</a></li>
              <li><a href={LEGAL_URL}>İstifadə qaydaları</a></li>
            </ul>
          </nav>
        </div>
        <div className="footer-base">
          <span>© 2026 «OMNİ GATE» MMC</span>
          <span>Qiymətlər və şərtlər mağazaların öz saytlarındakı kimidir; son qiyməti mağazada yoxlayın.</span>
        </div>
      </div>
    </footer>
  );
}
