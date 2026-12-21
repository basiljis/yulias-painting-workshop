import { createFileRoute } from "@tanstack/react-router";

import { siteUrl } from "@/lib/site-url";

const privatePaths = ["/account", "/admin", "/auth", "/reset-password", "/pay/", "/api/"];

/** robots.txt собирается из PUBLIC_SITE_URL, чтобы адрес карты сайта всегда был каноническим. */
export function robotsTxt() {
  return ["User-agent: *", "Allow: /", ...privatePaths.map((path) => `Disallow: ${path}`), "", `Sitemap: ${siteUrl("/sitemap.xml")}`, ""].join("\n");
}

export const Route = createFileRoute("/robots.txt")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: () => new Response(robotsTxt(), {
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
      }),
    },
  },
});
