import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import { SITE } from "./src/config/site";

// https://astro.build/config
// Static output, deployable to any static host (Coolify/Hetzner, Netlify, etc.).
// `site` powers canonical URLs, the sitemap and absolute OG image URLs; it lives in
// src/config/site.ts so there is a single source of truth for the production domain.
export default defineConfig({
  site: SITE.url,
  output: "static",
  trailingSlash: "ignore",
  integrations: [react(), sitemap()],
  vite: {
    plugins: [tailwindcss()],
  },
});
