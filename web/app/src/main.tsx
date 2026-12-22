import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router/dom";
import { restoreDeepLink } from "./lib/deep-link";
import { createRouter } from "./router";
import { AccountProvider } from "./components/Account";
import { CrashScreen } from "./components/CrashScreen";
import { errorReporter } from "./lib/error-report";
import "./styles/app.css";

// What breaks here reaches our Sentry (audit D19-03); no address, no report.
const report = errorReporter({ dsn: import.meta.env.VITE_SENTRY_DSN, app: "web" });
window.addEventListener("error", (e) => void report(e.error ?? e.message, "window"));
window.addEventListener("unhandledrejection", (e) => void report(e.reason, "promise"));

// Before the router reads the address.
restoreDeepLink();
const router = createRouter();

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 60_000 } },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <CrashScreen report={report}>
      <QueryClientProvider client={queryClient}>
        <AccountProvider>
          <RouterProvider router={router} onError={(error) => void report(error, "page")} />
        </AccountProvider>
      </QueryClientProvider>
    </CrashScreen>
  </StrictMode>,
);
