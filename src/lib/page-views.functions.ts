import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";

import { isBotUserAgent, isCountedPath, pageViewSchema } from "@/lib/page-view-schema";

/** Записывает просмотр страницы: без cookies, адресов и сведений о посетителе. */
export const recordPageView = createServerFn({ method: "POST" })
  .inputValidator((data) => pageViewSchema.parse(data))
  .handler(async ({ data }) => {
    if (!isCountedPath(data.path) || isBotUserAgent(getRequestHeader("user-agent") ?? "")) return { ok: true as const };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("page_views").insert({
      path: data.path, referrer_host: data.referrerHost, device: data.device, visit_id: data.visitId,
    });
    if (error) console.error("page view not saved", error.message);
    return { ok: true as const };
  });
