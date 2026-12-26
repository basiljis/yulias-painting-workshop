import { siteOrigin, siteUrl } from "@/lib/site-url";
import { workshopCardPrice } from "@/lib/workshop-pricing";

export const siteName = "Мастерская Юлии Просецкой";
const artistName = "Юлия Просецкая";
/** Адрес и телефон мастерской, показанные на странице «Контакты». */
export const studioAddress = { streetAddress: "Малый Каковинский переулок, 3", addressLocality: "Москва", addressCountry: "RU" };
const studioPhone = "+79091565640";

type JsonLd = Record<string, unknown>;
export type SocialLinks = { telegram: string; instagram: string; whatsapp: string };
type ServiceInfo = { goal: string; slug: string; description: string; price: number; capacityText?: string; h1?: string };

/** Картинки превью лежат в public/og и отдаются с канонического домена. */
export const homeImage = "/og/home.jpg";
export const contactsImage = "/og/contacts.jpg";
export const defaultWorkshopImage = "/og/workshop.jpg";

/** Адрес превью мастер-класса: своя картина — через постоянный адрес сайта, иначе общая. */
export function workshopImagePath(workshop: { slug: string; image?: string | null }) {
  return workshop.image ? `/og/workshops/${workshop.slug}` : defaultWorkshopImage;
}

/** JSON-LD внутри <script>: символ «<» экранируется, чтобы текст не мог закрыть тег. */
function jsonLdScript(data: JsonLd) {
  return { type: "application/ld+json", children: JSON.stringify(data).replace(/</g, "\\u003c") };
}

/** Заголовки открытой страницы: canonical и og:url всегда на каноническом домене. */
export function pageHead(input: { title: string; description: string; path: string; ogDescription?: string; card?: "summary" | "summary_large_image"; jsonLd?: JsonLd[]; image?: { path: string; alt: string } }) {
  const url = siteUrl(input.path);
  const image = input.image ? siteUrl(input.image.path) : undefined;
  return {
    meta: [
      { title: input.title },
      { name: "description", content: input.description },
      { property: "og:title", content: input.title },
      { property: "og:description", content: input.ogDescription ?? input.description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: url },
      { property: "og:site_name", content: siteName },
      { property: "og:locale", content: "ru_RU" },
      { name: "twitter:card", content: input.card ?? (image ? "summary_large_image" : "summary") },
      ...(image && input.image ? [
        { property: "og:image", content: image },
        { property: "og:image:alt", content: input.image.alt },
        { name: "twitter:image", content: image },
      ] : []),
    ],
    links: [{ rel: "canonical", href: url }],
    scripts: (input.jsonLd ?? []).map(jsonLdScript),
  };
}

export function workshopPath(slug: string) {
  return `/workshops/${slug}`;
}

/** Ссылки на соцсети из опубликованных настроек; пустые и не https пропускаются. */
export function socialProfiles(links: Partial<SocialLinks> | null | undefined): string[] {
  return [links?.telegram, links?.instagram, links?.whatsapp].filter((url): url is string => typeof url === "string" && url.startsWith("https://"));
}

/** Настройки сайта, загруженные корневым маршрутом, — для JSON-LD в head(). */
export function socialLinksFromMatches(matches: ReadonlyArray<{ routeId: string; loaderData?: unknown }>): Partial<SocialLinks> | undefined {
  const data = matches.find((match) => match.routeId === "__root__")?.loaderData;
  if (!data || typeof data !== "object" || !("socialLinks" in data)) return undefined;
  const links = data.socialLinks;
  return links && typeof links === "object" ? (links as Partial<SocialLinks>) : undefined;
}

export function websiteJsonLd(): JsonLd {
  const origin = siteOrigin();
  return { "@context": "https://schema.org", "@type": "WebSite", "@id": `${origin}/#website`, name: siteName, url: `${origin}/`, inLanguage: "ru", publisher: { "@id": `${origin}/#organization` } };
}

export function personJsonLd(links?: Partial<SocialLinks>): JsonLd {
  const origin = siteOrigin();
  const sameAs = socialProfiles(links);
  return { "@context": "https://schema.org", "@type": "Person", "@id": `${origin}/#artist`, name: artistName, jobTitle: "Художник", url: `${origin}/`, ...(sameAs.length ? { sameAs } : {}) };
}

/** Мастерская как организация; с адресом и телефоном — только там, где они показаны на странице. */
export function organizationJsonLd(links?: Partial<SocialLinks>, options: { withAddress?: boolean } = {}): JsonLd {
  const origin = siteOrigin();
  const sameAs = socialProfiles(links);
  return {
    "@context": "https://schema.org",
    "@type": options.withAddress ? "LocalBusiness" : "Organization",
    "@id": `${origin}/#organization`,
    name: siteName,
    url: `${origin}/`,
    founder: { "@type": "Person", "@id": `${origin}/#artist`, name: artistName },
    ...(options.withAddress ? { address: { "@type": "PostalAddress", ...studioAddress }, telephone: studioPhone } : {}),
    ...(sameAs.length ? { sameAs } : {}),
  };
}

export function breadcrumbJsonLd(name: string, path: string): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: siteName, item: siteUrl("/") },
      { "@type": "ListItem", position: 2, name, item: siteUrl(path) },
    ],
  };
}

export function serviceJsonLd(service: ServiceInfo): JsonLd {
  const origin = siteOrigin();
  const url = siteUrl(workshopPath(service.slug));
  // Цена — та же «от … ₽ за участника», что видна на странице; без цены предложение не добавляется.
  const offer = { "@type": "Offer", url, priceCurrency: "RUB", price: service.price, description: [workshopCardPrice(service.price), service.capacityText].filter(Boolean).join(". ") };
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": `${url}#service`,
    name: service.h1 ?? service.goal,
    description: service.description,
    url,
    provider: { "@type": "Organization", "@id": `${origin}/#organization`, name: siteName },
    ...(service.price > 0 ? { offers: offer } : {}),
  };
}

/** Список опубликованных мастер-классов главной страницы. */
export function serviceListJsonLd(services: ServiceInfo[]): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Мастер-классы",
    itemListElement: services.map((service, index) => ({
      "@type": "ListItem", position: index + 1, name: service.goal, url: siteUrl(workshopPath(service.slug)),
    })),
  };
}

export function workshopJsonLd(service: ServiceInfo): JsonLd[] {
  return [serviceJsonLd(service), breadcrumbJsonLd(service.h1 ?? service.goal, workshopPath(service.slug))];
}
