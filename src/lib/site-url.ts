/** Адрес сайта для ссылок в письмах, когда адрес запроса неизвестен или ему нельзя доверять. */
export const defaultSiteOrigin = "https://prosetskaya.pro";

/** Письма всегда ведут на опубликованный домен, независимо от источника запроса. */
export function resolveSiteOrigin(_requestOrigin?: string | null, _configured?: string | null) {
  return defaultSiteOrigin;
}

/** Сохраняет путь и одноразовый код, но заменяет любой исходный домен. */
export function canonicalEmailUrl(value: string) {
  try {
    const url = new URL(value, defaultSiteOrigin);
    return `${defaultSiteOrigin}${url.pathname}${url.search}${url.hash}`;
  } catch {
    return defaultSiteOrigin;
  }
}
