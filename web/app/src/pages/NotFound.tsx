import { Link, isRouteErrorResponse, useRouteError } from "react-router";
import { EmptyState } from "../components/States";
import { paths } from "../lib/links";
import { usePageTitle } from "../lib/use-page-title";

export function NotFound() {
  usePageTitle("Səhifə tapılmadı");
  return (
    <div className="shell">
      <EmptyState
        art="stores"
        title="Bu səhifə tapılmadı"
        text="Endirim bitmiş və ya ünvan dəyişmiş ola bilər."
        action={
          <Link className="btn btn-dark" to={paths.home}>
            Ana səhifəyə qayıdın
          </Link>
        }
      />
    </div>
  );
}

/** Router-level crash screen: keeps the user on the site with a way back. */
export function RouteError() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFound />;
  return (
    <div className="shell">
      <div className="state" role="alert">
        <h2>Səhifəni açmaq alınmadı</h2>
        <p>Səhifəni yeniləyin. Problem təkrarlanarsa, support@dropy.az ünvanına yazın.</p>
        <a className="btn btn-dark" href="/app/">
          Ana səhifəyə qayıdın
        </a>
      </div>
    </div>
  );
}
