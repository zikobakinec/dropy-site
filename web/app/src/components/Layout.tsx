import { Outlet, ScrollRestoration } from "react-router";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { useAccount } from "./Account";
import { AccountMenu } from "./AccountMenu";

export function Layout() {
  const { favorites } = useAccount();
  return (
    <>
      <a className="skip" href="#main">
        Əsas məzmuna keçin
      </a>
      <Header account={<AccountMenu />} savedCount={favorites.length} />
      <main id="main" className="page">
        <Outlet />
      </main>
      <Footer />
      <ScrollRestoration />
    </>
  );
}
