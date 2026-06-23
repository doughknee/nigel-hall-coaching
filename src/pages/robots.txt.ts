import type { APIRoute } from "astro";
import { META } from "../config/site";

/** robots.txt generated from config so the sitemap URL stays single-sourced. */
export const GET: APIRoute = () => {
  const sitemap = new URL("sitemap-index.xml", META.url).href;
  const body = `User-agent: *
Allow: /

Sitemap: ${sitemap}
`;
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
