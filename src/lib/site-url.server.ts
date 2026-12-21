import { defaultSiteOrigin } from "@/lib/site-url";

/** Все письма ведут на опубликованный домен, в том числе отправленные из предпросмотра. */
export function currentSiteOrigin() {
  return defaultSiteOrigin;
}
