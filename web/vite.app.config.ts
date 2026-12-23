import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve, normalize, sep } from "node:path";
import { createReadStream, existsSync, statSync } from "node:fs";
import type { Connect, Plugin } from "vite";

const SITE_ROOT = resolve(import.meta.dirname, "..");
const TYPES: Record<string, string> = { png: "image/png", webp: "image/webp", js: "text/javascript", css: "text/css", svg: "image/svg+xml" };

// The app links the site's shared files (/assets/icon.png, the 3D poster) by
// their production path. In dev and preview they live outside the app root,
// so this serves <repo>/assets/* read-only, as GitHub Pages does.
function siteAssets(): Plugin {
  const handler: Connect.NextHandleFunction = (req, res, next) => {
    const url = (req.url ?? "").split("?")[0]!;
    if (!url.startsWith("/assets/")) return next();
    const file = normalize(resolve(SITE_ROOT, "." + decodeURIComponent(url)));
    if (!file.startsWith(resolve(SITE_ROOT, "assets") + sep) || !existsSync(file) || !statSync(file).isFile()) return next();
    res.setHeader("Content-Type", TYPES[file.split(".").pop() ?? ""] ?? "application/octet-stream");
    createReadStream(file).pipe(res);
  };
  return { name: "dropy-site-assets", configureServer: (s) => void s.middlewares.use(handler), configurePreviewServer: (s) => void s.middlewares.use(handler) };
}

// dropy.az/app/: the discount site (second entry of this Vite project).
// Its own build so the landing's /assets/web bundle and the app never share
// hashed chunks: `npm run build:app` writes only <repo>/app/, which GitHub
// Pages serves at https://dropy.az/app/. Source lives in app/src/ and
// imports the landing's tokens, fonts and 3D scene code directly.
export default defineConfig(() => ({
  root: resolve(import.meta.dirname, "app"),
  base: "/app/",
  publicDir: resolve(import.meta.dirname, "app/public"),
  envDir: import.meta.dirname,
  plugins: [react(), siteAssets()],
  server: {
    port: 5174,
    fs: { allow: [import.meta.dirname] },
    // Local only: api.dropy.az answers a browser that comes from dropy.az.
    proxy: {
      "/__feed": { target: "https://api.dropy.az", changeOrigin: true, headers: { origin: "https://dropy.az" }, rewrite: (p) => p.replace(/^\/__feed/, "/feed") },
      "/rest/v1": { target: "https://api.dropy.az", changeOrigin: true, headers: { origin: "https://dropy.az" } },
    },
  },
  build: {
    outDir: resolve(import.meta.dirname, "../app"),
    emptyOutDir: true,
    assetsDir: "assets",
    target: "es2020",
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/three") || id.includes("@react-three")) return "three";
          if (id.includes("@supabase")) return "supabase";
          if (id.includes("node_modules/react") || id.includes("node_modules/scheduler") || id.includes("react-router")) return "react";
          return undefined;
        },
      },
    },
  },
}));
