import { getRequest } from "@tanstack/react-start/server";

import { resolveSiteOrigin } from "@/lib/site-url";

/** Адрес сайта, с которого пришёл текущий запрос, если это один из наших адресов. */
export function currentSiteOrigin() {
  let origin: string | null = null;
  try {
    const request = getRequest();
    origin = request.headers.get("origin") ?? new URL(request.url).origin;
  } catch {
    origin = null;
  }
  return resolveSiteOrigin(origin, process.env["SITE_URL"]);
}
