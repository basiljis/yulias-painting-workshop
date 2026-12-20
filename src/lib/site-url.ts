/** Адрес сайта для ссылок в письмах, когда адрес запроса неизвестен или ему нельзя доверять. */
export const defaultSiteOrigin = "https://yulias-painting-workshop.lovable.app";

const projectId = "67b7ac51-0691-4702-aa04-9c870bad1b24";
const ownHosts = new Set(["prosetskaya.pro", "yulias-painting-workshop.lovable.app"]);

function parse(value: string | null | undefined) {
  if (!value) return null;
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

/**
 * Ссылки в письмах (сброс пароля, оплата) ведут только на собственные адреса сайта. Адрес из
 * запроса задаёт вызывающая сторона, поэтому чужой адрес заменяется основным — иначе письмо
 * с одноразовой ссылкой можно было бы направить на посторонний сайт.
 */
export function resolveSiteOrigin(requestOrigin: string | null | undefined, configured?: string | null) {
  const fallback = parse(configured)?.origin ?? defaultSiteOrigin;
  const url = parse(requestOrigin);
  if (!url) return fallback;
  const host = url.hostname;
  if (host === "localhost" || host === "127.0.0.1") return url.origin;
  if (url.protocol !== "https:") return fallback;
  const preview = host.includes(projectId) && (host.endsWith(".lovable.app") || host.endsWith(".lovableproject.com"));
  return ownHosts.has(host) || preview || url.origin === fallback ? url.origin : fallback;
}
