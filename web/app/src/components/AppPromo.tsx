import { quickArt } from "../lib/categories";
import { StoreBadges } from "./StoreBadges";
import { useT } from "../i18n";

export function AppPromo() {
  const { t } = useT();
  return (
    <section className="section" aria-labelledby="app-promo">
      <div className="shell">
        <div className="app-promo">
          <div>
            <h2 id="app-promo">{t("promo.title")}</h2>
            <p>{t("promo.text")}</p>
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
  const { t } = useT();
  return (
    <div className="app-note">
      <p>
        <b>{feature}</b> {t("app.only")}
      </p>
      <a className="btn btn-dark" href="/yukle/">
        {t("app.download")}
      </a>
    </div>
  );
}
