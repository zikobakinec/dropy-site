import { Link } from "react-router";
import { usePaths, useT } from "../i18n";
import { StoreLogo } from "./StoreLogo";

type Item = { slug: string; name: string; logoUrl?: string; count: number };

export function StoreBand({ stores }: { stores: Item[] | undefined }) {
  const paths = usePaths();
  const { t } = useT();
  return (
    <section className="section" aria-labelledby="home-stores">
      <div className="shell">
        <div className="section-head">
          <div>
            <h2 id="home-stores">{t("band.title")}</h2>
          </div>
          <Link className="link" to={paths.stores}>
            {t("band.all")}
          </Link>
        </div>
        <ul className="store-band" style={{ listStyle: "none", margin: 0 }}>
          {(stores ?? Array.from({ length: 10 }, (_, i): Item => ({ slug: String(i), name: "", count: 0 }))).map((s) =>
            s.name ? (
              <li key={s.slug}>
                <Link className="store-pill" to={paths.store(s.slug)}>
                  <StoreLogo name={s.name} url={s.logoUrl} size={38} />
                  <span>
                    {s.name} <small className="num">{s.count}</small>
                  </span>
                </Link>
              </li>
            ) : (
              <li key={s.slug} className="skel" style={{ width: 170, height: 50, borderRadius: 999, flex: "none" }} aria-hidden="true" />
            ),
          )}
        </ul>
      </div>
    </section>
  );
}
