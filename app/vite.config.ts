import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// BASE_PATH lets the app live under a sub-path, e.g. /Learn-bettR/ on GitHub Pages.
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const base = env.BASE_PATH ?? "/";

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate", // new versions apply on the next load, no tap needed
      includeAssets: ["icons/*.png"],
      manifest: {
        name: "Learn-bettR",
        short_name: "Learn-bettR",
        description: "A reels-style feed of computer-science lessons and reviews.",
        display: "standalone",
        orientation: "portrait",
        start_url: base,
        scope: base,
        background_color: "#0b0b0f",
        theme_color: "#0b0b0f",
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,png,svg,json,woff2}"],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallback: "index.html",
      },
    }),
  ],
});
