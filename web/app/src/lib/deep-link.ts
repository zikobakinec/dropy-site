// GitHub Pages has no SPA fallback: /app/kampaniya/<id> is not a file, so the
// site's 404.html sends the browser to /app/?p=<path> (see the /app/ block in
// <repo>/404.html). Before the router starts, the original address is put back.

/** The in-app path carried by ?p=, or null. Only a same-site path is accepted. */
export function restoredPath(search: string): string | null {
  const p = new URLSearchParams(search).get("p");
  if (!p || !p.startsWith("/") || p.startsWith("//") || p.includes("\\")) return null;
  return p;
}

export function restoreDeepLink(base = "/app"): void {
  const p = restoredPath(location.search);
  if (p) history.replaceState(history.state, "", base + p + location.hash);
}
