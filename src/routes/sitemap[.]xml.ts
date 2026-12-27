import { createFileRoute } from "@tanstack/react-router";
import { getRouterInstance } from "@tanstack/react-start";

import {
  isSitemapRouteIncluded,
  sitemapPathForLocation,
  sitemapStaticPaths,
  sitemapXML,
  type SitemapEntry,
} from "@/lib/sitemap";
import { siteOrigin } from "@/lib/site-url";
import type { Database } from "@/integrations/supabase/types";

const workshopRouteId = "/workshops/$slug";

export const Route = createFileRoute("/sitemap.xml")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async () => {
        const router = await getRouterInstance();
        const entries: SitemapEntry[] = sitemapStaticPaths(router).map((path) => ({ path }));

        const groupRouteId = "/groups/$sessionId";
        if (isSitemapRouteIncluded(router.routesById[workshopRouteId]) || isSitemapRouteIncluded(router.routesById[groupRouteId])) {
          const { createClient } = await import("@supabase/supabase-js");
          const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
          const supabase = createClient<Database>(process.env["SUPABASE_URL"]!, key, {
            auth: { persistSession: false, autoRefreshToken: false },
            global: { fetch: (input, init) => {
              const headers = new Headers(init?.headers);
              // Opaque sb_ keys are not JWTs; send apikey without the default bearer.
              if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
              headers.set("apikey", key);
              return fetch(input, { ...init, headers });
            } },
          });

          const pageSize = 1000;
          for (let offset = 0; isSitemapRouteIncluded(router.routesById[workshopRouteId]); ) {
            const { data, error } = await supabase.from("workshop_types").select("slug")
              .eq("is_published", true).order("slug")
              .range(offset, offset + pageSize - 1);
            if (error) throw error;
            if (data.length === 0) break;
            for (const row of data) {
              const location = router.buildLocation({
                to: "/workshops/$slug", params: { slug: row.slug }, search: () => ({}), hash: "",
              });
              const path = sitemapPathForLocation(router, location, workshopRouteId);
              if (path) entries.push({ path });
            }
            offset += data.length;
          }
          const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Moscow" }).format(new Date());
          for (let offset = 0; isSitemapRouteIncluded(router.routesById[groupRouteId]); ) {
            const { data, error } = await supabase.from("group_sessions").select("id")
              .eq("is_published", true).or(`session_date.gte.${today},second_session_date.gte.${today}`).order("id").range(offset, offset + pageSize - 1);
            if (error) throw error;
            if (data.length === 0) break;
            for (const row of data) {
              const location = router.buildLocation({ to: "/groups/$sessionId", params: { sessionId: row.id }, search: () => ({}), hash: "" });
              const path = sitemapPathForLocation(router, location, groupRouteId);
              if (path) entries.push({ path });
            }
            offset += data.length;
          }
        }

        if (entries.length === 0) {
          return new Response("No public pages are included in this sitemap", {
            status: 404,
            headers: { "Cache-Control": "no-store" },
          });
        }
        return new Response(sitemapXML(siteOrigin(), entries), {
          headers: { "Content-Type": "application/xml", "Cache-Control": "public, max-age=3600" },
        });
      },
    },
  },
});
