import { createFileRoute } from "@tanstack/react-router";

import { defaultWorkshopImage } from "@/lib/seo";

/**
 * Картинка для превью ссылки на мастер-класс по постоянному адресу сайта.
 * Отдаёт только картину опубликованного мастер-класса — ту же, что видна на его странице.
 */
export const Route = createFileRoute("/og/workshops/$slug")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async ({ params }) => {
        const fallback = () => new Response(null, { status: 302, headers: { Location: defaultWorkshopImage, "Cache-Control": "public, max-age=3600" } });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data } = await supabaseAdmin.from("workshop_types").select("image_path")
          .eq("slug", params.slug).eq("is_published", true).maybeSingle();
        if (!data?.image_path) return fallback();
        const file = await supabaseAdmin.storage.from("workshop-themes").download(data.image_path);
        if (file.error || !file.data) return fallback();
        return new Response(file.data, {
          headers: { "Content-Type": file.data.type || "image/jpeg", "Cache-Control": "public, max-age=3600" },
        });
      },
    },
  },
});
