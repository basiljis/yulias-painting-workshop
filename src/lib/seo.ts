import { siteOrigin, siteUrl } from "@/lib/site-url";

export const siteName = "Мастерская Юлии Просецкой";

type JsonLd = Record<string, unknown>;

/** JSON-LD внутри <script>: символ «<» экранируется, чтобы текст не мог закрыть тег. */
function jsonLdScript(data: JsonLd) {
  return { type: "application/ld+json", children: JSON.stringify(data).replace(/</g, "\\u003c") };
}

/** Заголовки открытой страницы: canonical и og:url всегда на каноническом домене. */
export function pageHead(input: { title: string; description: string; path: string; ogDescription?: string; card?: "summary" | "summary_large_image"; jsonLd?: JsonLd[] }) {
  const url = siteUrl(input.path);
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
      { name: "twitter:card", content: input.card ?? "summary" },
    ],
    links: [{ rel: "canonical", href: url }],
    scripts: (input.jsonLd ?? []).map(jsonLdScript),
  };
}

/** Страница, которую нельзя показывать в поиске (например, ненайденный мастер-класс). */
export function noindexHead(title: string, description: string) {
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { name: "robots", content: "noindex" },
    ],
  };
}

export function workshopPath(goal: string) {
  return `/workshops/${encodeURIComponent(goal)}`;
}

export function organizationJsonLd(): JsonLd {
  const origin = siteOrigin();
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": `${origin}/#organization`,
    name: siteName,
    description: "Персональные и групповые мастер-классы по живописи с художником Юлией Просецкой.",
    url: `${origin}/`,
    telephone: "+79091565640",
    email: "info@prosetskaya.ru",
    address: { "@type": "PostalAddress", streetAddress: "Малый Каковинский переулок, 3", addressLocality: "Москва", addressCountry: "RU" },
    founder: { "@type": "Person", name: "Юлия Просецкая" },
  };
}

export function websiteJsonLd(): JsonLd {
  const origin = siteOrigin();
  return { "@context": "https://schema.org", "@type": "WebSite", "@id": `${origin}/#website`, name: siteName, url: `${origin}/`, inLanguage: "ru" };
}

export function workshopJsonLd(workshop: { goal: string; description: string; price: number }): JsonLd[] {
  const origin = siteOrigin();
  const url = siteUrl(workshopPath(workshop.goal));
  return [
    {
      "@context": "https://schema.org",
      "@type": "Service",
      name: workshop.goal,
      description: workshop.description,
      url,
      serviceType: "Мастер-класс по живописи",
      areaServed: "Москва",
      provider: { "@id": `${origin}/#organization` },
      ...(workshop.price > 0 ? { offers: { "@type": "Offer", price: workshop.price, priceCurrency: "RUB", url } } : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Мастер-классы", item: `${origin}/` },
        { "@type": "ListItem", position: 2, name: workshop.goal, item: url },
      ],
    },
  ];
}
