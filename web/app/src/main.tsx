import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router/dom";
import { restoreDeepLink } from "./lib/deep-link";
import { createRouter } from "./router";
import { AccountProvider } from "./components/Account";
import { AuthModal } from "./components/AuthModal";
import "./styles/app.css";

// Before the router reads the address.
restoreDeepLink();
const router = createRouter();

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 60_000 } },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AccountProvider>
        <RouterProvider router={router} />
        <AuthModal />
      </AccountProvider>
    </QueryClientProvider>
  </StrictMode>,
);
