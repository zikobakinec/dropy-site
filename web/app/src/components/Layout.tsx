import { Outlet, ScrollRestoration } from "react-router";
import { Footer } from "./Footer";
import { Header } from "./Header";

export function Layout() {
  return (
    <>
      <a className="skip" href="#main">
        Əsas məzmuna keçin
      </a>
      <Header />
      <main id="main" className="page">
        <Outlet />
      </main>
      <Footer />
      <ScrollRestoration />
    </>
  );
}
