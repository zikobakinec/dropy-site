import { Link, isRouteErrorResponse, useRouteError } from "react-router";
import { EmptyState } from "../components/States";
import { switchLang, usePaths, useT } from "../i18n";
import { usePageTitle } from "../lib/use-page-title";

export function NotFound() {
  const paths = usePaths();
  const { t } = useT();
  usePageTitle(t("nf.title"));
  return (
    <div className="shell">
      <EmptyState
        art="stores"
        title={t("nf.heading")}
        text={t("nf.text")}
        action={
          <Link className="btn btn-dark" to={paths.home}>
            {t("nf.back")}
          </Link>
        }
      />
    </div>
  );
}

/** Router-level crash screen: keeps the user on the site with a way back. */
export function RouteError() {
  const error = useRouteError();
  const { t, lang } = useT();
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFound />;
  return (
    <div className="shell">
      <div className="state" role="alert">
        <h2>{t("err.title")}</h2>
        <p>{t("err.text")}</p>
        <a className="btn btn-dark" href={`/app${switchLang("/", lang)}`}>
          {t("nf.back")}
        </a>
      </div>
    </div>
  );
}
