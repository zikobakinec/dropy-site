import { quickArt } from "../lib/categories";
import { StoreBadges } from "./StoreBadges";

export function AppPromo() {
  return (
    <section className="section" aria-labelledby="app-promo">
      <div className="shell">
        <div className="app-promo">
          <div>
            <h2 id="app-promo">Endirim başlayanda xəbəriniz olsun</h2>
            <p>Dropy.az tətbiqində izlədiyiniz mağazanın yeni endirimi, qiyməti düşən məhsul və supermarket kataloqları üçün bildiriş alırsınız. Saytda yadda saxladıqlarınız tətbiqdə də görünür.</p>
            <div className="stores">
              <StoreBadges />
            </div>
          </div>
          <img className="art" src={quickArt("bell")} alt="" width={152} height={152} loading="lazy" />
        </div>
      </div>
    </section>
  );
}

/** Shown where the app has a feature the site does not (price alerts, family list, Klub, invites). */
export function AppOnlyNote({ feature }: { feature: string }) {
  return (
    <div className="app-note">
      <p>
        <b>{feature}</b> Dropy.az tətbiqindədir.
      </p>
      <a className="btn btn-dark" href="/yukle/">
        Tətbiqi yükləyin
      </a>
    </div>
  );
}
