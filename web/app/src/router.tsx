import { createBrowserRouter } from "react-router";
import { Layout } from "./components/Layout";
import { Home } from "./pages/Home";
import { NotFound, RouteError } from "./pages/NotFound";
import { Pending } from "./pages/Pending";

// Deep links (/app/kampaniya/<id> …) reach index.html through the 404.html
// redirect on GitHub Pages (stage 4) and the Vite dev/preview server's SPA fallback.
export const routes = [
  {
    path: "/",
    element: <Layout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Home /> },
      { path: "axtaris", element: <Pending title="Axtarış" /> },
      { path: "kateqoriya/:slug", element: <Pending title="Kateqoriya" /> },
      { path: "kampaniya/:id", element: <Pending title="Endirim" /> },
      { path: "magaza/:slug", element: <Pending title="Mağaza" /> },
      { path: "magazalar", element: <Pending title="Mağazalar" /> },
      { path: "yaddas", element: <Pending title="Yaddaş" /> },
      { path: "profil", element: <Pending title="Profil" /> },
      { path: "*", element: <NotFound /> },
    ],
  },
];

export const router = createBrowserRouter(routes, { basename: "/app" });
