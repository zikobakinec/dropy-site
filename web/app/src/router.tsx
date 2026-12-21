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

// Deep links (/app/kampaniya/<id> …) reach index.html through the 404.html
// redirect on GitHub Pages (stage 4) and the Vite dev/preview server's SPA fallback.
export const routes = [
  {
    path: "/",
    element: <Layout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Home /> },
      { path: "axtaris", element: <SearchPage /> },
      { path: "kateqoriya/:slug", element: <CategoryPage /> },
      { path: "kampaniya/:id", element: <DealPage /> },
      { path: "magaza/:slug", element: <StorePage /> },
      { path: "magazalar", element: <StoresPage /> },
      { path: "yaddas", element: <SavedPage /> },
      { path: "profil", element: <ProfilePage /> },
      { path: "*", element: <NotFound /> },
    ],
  },
];

/** Created after restoreDeepLink() has put a 404-redirected address back (main.tsx). */
export const createRouter = () => createBrowserRouter(routes, { basename: "/app" });
