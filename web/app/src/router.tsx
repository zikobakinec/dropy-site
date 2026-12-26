import { createBrowserRouter } from "react-router";
import { Layout } from "./components/Layout";
import { Home } from "./pages/Home";
import { NotFound, RouteError } from "./pages/NotFound";
import { SavedPage } from "./pages/Saved";
import { ProfilePage } from "./pages/Profile";
import { CategoryPage } from "./pages/Category";
import { SearchPage } from "./pages/Search";
import { DealPage } from "./pages/Deal";
import { StorePage } from "./pages/Store";
import { StoresPage } from "./pages/Stores";
import { CompareListPage } from "./pages/CompareList";
import { PriceComparePage } from "./pages/PriceCompare";
import { ProductPage } from "./pages/Product";

// Deep links (/app/kampaniya/<id> …) reach index.html through the 404.html
// redirect on GitHub Pages (stage 4) and the Vite dev/preview server's SPA fallback.
const pages = () => [
      { index: true, element: <Home /> },
      { path: "axtaris", element: <SearchPage /> },
      { path: "kateqoriya/:slug", element: <CategoryPage /> },
      { path: "kampaniya/:id", element: <DealPage /> },
      { path: "magaza/:slug", element: <StorePage /> },
      { path: "magazalar", element: <StoresPage /> },
      { path: "muqayise", element: <CompareListPage /> },
      { path: "harada-ucuzdur", element: <PriceComparePage /> },
      { path: "mehsul", element: <ProductPage /> },
      { path: "yaddas", element: <SavedPage /> },
      { path: "profil", element: <ProfilePage /> },
      { path: "*", element: <NotFound /> },
];

// Azerbaijani at /app/…, Russian at /app/ru/…, English at /app/en/… (same pages).
export const routes = ["/", "/ru", "/en"].map((path) => ({ path, element: <Layout />, errorElement: <RouteError />, children: pages() }));

/** Created after restoreDeepLink() has put a 404-redirected address back (main.tsx). */
export const createRouter = () => createBrowserRouter(routes, { basename: "/app" });
