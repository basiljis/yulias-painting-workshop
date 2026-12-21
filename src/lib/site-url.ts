/**
 * Единственный источник адреса сайта: переменная PUBLIC_SITE_URL.
 * Значение ниже — тот же адрес на случай, когда переменная не задана или недоступна (браузер).
 * Адрес никогда не берётся из запроса, поэтому технические домены не попадают
 * в canonical, og:url, JSON-LD, карту сайта, robots.txt и письма.
 */
export const defaultSiteOrigin = "https://prosetskaya.pro";

const technicalHost = /(^|\.)(lovable\.app|lovable\.dev|lovableproject\.com|lovableproject-dev\.com|gpt-eng\.com|gptengineer\.run|workers\.dev|localhost)$|^\d+(\.\d+){3}$/;

/** Принимает только адрес https без пути и не на техническом домене. */
export function normalizeSiteOrigin(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    if (url.pathname !== "/" || url.search || url.hash) return null;
    if (technicalHost.test(url.hostname)) return null;
    return url.origin;
  } catch {
    return null;
  }
}

/** Канонический адрес сайта для всех абсолютных ссылок. */
export function siteOrigin(): string {
  const configured = typeof process !== "undefined" ? process.env?.["PUBLIC_SITE_URL"] : undefined;
  return normalizeSiteOrigin(configured) ?? defaultSiteOrigin;
}

/** Абсолютный адрес страницы сайта на каноническом домене. */
export function siteUrl(path: string): string {
  return new URL(path.startsWith("/") ? path : `/${path}`, siteOrigin()).href;
}

/** Письма всегда ведут на опубликованный домен, независимо от источника запроса. */
export function resolveSiteOrigin(_requestOrigin?: string | null, _configured?: string | null) {
  return siteOrigin();
}

/** Сохраняет путь и одноразовый код, но заменяет любой исходный домен. */
export function canonicalEmailUrl(value: string) {
  const origin = siteOrigin();
  try {
    const url = new URL(value, origin);
    return `${origin}${url.pathname}${url.search}${url.hash}`;
  } catch {
    return origin;
  }
}
