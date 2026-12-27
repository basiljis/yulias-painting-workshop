import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { defaultWorkshopImage } from "@/lib/seo";

export const Route = createFileRoute("/og/groups/$sessionId")({
  staticData: { sitemap: false },
  server: { handlers: { GET: async ({ params }) => {
    if (!z.uuid().safeParse(params.sessionId).success) return new Response(null, { status: 404 });
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Moscow" }).format(new Date());
    const { data, error } = await supabaseAdmin.from("group_sessions").select("image_path, image_url")
      .eq("id", params.sessionId).eq("is_published", true).or(`session_date.gte.${today},second_session_date.gte.${today}`).maybeSingle();
    if (error) return new Response(null, { status: 503 });
    if (!data) return new Response(null, { status: 404 });
    if (data.image_path) {
      const file = await supabaseAdmin.storage.from("workshop-themes").download(data.image_path);
      if (file.data && !file.error) return new Response(file.data, { headers: {
        "Content-Type": file.data.type || "image/jpeg", "Cache-Control": "public, max-age=3600",
      } });
    }
    // Legacy external pictures are not fetched server-side or embedded as expiring head URLs.
    return new Response(null, { status: 302, headers: { Location: defaultWorkshopImage, "Cache-Control": "public, max-age=3600" } });
  } } },
});