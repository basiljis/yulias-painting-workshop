import { afterEach, describe, expect, it } from "vitest";

import { organizationJsonLd, pageHead, personJsonLd, serviceJsonLd, socialProfiles, workshopImagePath, workshopJsonLd, workshopPath } from "@/lib/seo";
import { notFoundHead } from "@/components/NotFoundPage";
import { normalizeSiteOrigin, siteOrigin, siteUrl } from "@/lib/site-url";

afterEach(() => { delete process.env["PUBLIC_SITE_URL"]; });
const site = "https://" + "prosetskaya.pro";
const service = { goal: "Картина в подарок", slug: "kartina-v-podarok", description: "d", price: 35000, capacityText: "Рассчитано на 1 человека" };

describe("канонический адрес сайта", () => {
  it("по умолчанию — prosetskaya.pro", () => {
    expect(siteOrigin()).toBe(site);
    expect(siteUrl("/sitemap.xml")).toBe(`${site}/sitemap.xml`);
  });

  it("берётся из PUBLIC_SITE_URL", () => {
    process.env["PUBLIC_SITE_URL"] = "https://example.art/";
    expect(siteOrigin()).toBe("https://example.art");
  });

  it("технические домены и небезопасные адреса отклоняются", () => {
    for (const value of ["https://yulias-painting-workshop.lovable.app", "https://id-preview--x.lovable.app", "http://prosetskaya.pro", "https://localhost", "https://prosetskaya.pro/path", "not a url", ""]) {
      expect(normalizeSiteOrigin(value)).toBeNull();
      process.env["PUBLIC_SITE_URL"] = value;
      expect(siteOrigin()).toBe(site);
    }
  });

  it("canonical, og:url и JSON-LD используют канонический домен и латинский адрес", () => {
    const head = pageHead({ title: "t", description: "d", path: workshopPath(service.slug), jsonLd: workshopJsonLd(service) });
    const url = `${site}/workshops/kartina-v-podarok`;
    expect(head.links).toEqual([{ rel: "canonical", href: url }]);
    expect(head.meta).toContainEqual({ property: "og:url", content: url });
    expect(JSON.stringify(head)).not.toContain("lovable.app");
    for (const script of head.scripts) expect(() => JSON.parse(script.children)).not.toThrow();
  });
});

describe("JSON-LD", () => {
  it("услуга содержит предложение с ценой из данных, без отзывов и рейтингов", () => {
    const data = serviceJsonLd(service);
    expect(data["@type"]).toBe("Service");
    expect(data["offers"]).toMatchObject({ "@type": "Offer", price: 35000, priceCurrency: "RUB", url: `${site}/workshops/kartina-v-podarok` });
    expect(JSON.stringify(data)).not.toMatch(/aggregateRating|review|openingHours/i);
  });

  it("без цены предложение не добавляется", () => {
    expect(serviceJsonLd({ ...service, price: 0 })).not.toHaveProperty("offers");
  });

  it("адрес есть только у LocalBusiness страницы контактов", () => {
    expect(organizationJsonLd()).not.toHaveProperty("address");
    expect(organizationJsonLd()["@type"]).toBe("Organization");
    expect(organizationJsonLd(undefined, { withAddress: true })).toMatchObject({ "@type": "LocalBusiness", address: { streetAddress: "Малый Каковинский переулок, 3", addressLocality: "Москва" } });
  });

  it("соцсети берутся из настроек, пустые и небезопасные ссылки пропускаются", () => {
    expect(socialProfiles({ telegram: "https://t.me/x", instagram: "", whatsapp: "http://wa.me/1" })).toEqual(["https://t.me/x"]);
    expect(personJsonLd({ telegram: "", instagram: "", whatsapp: "" })).not.toHaveProperty("sameAs");
  });

  it("название услуги и хлебная крошка совпадают с видимым H1", () => {
    const [serviceData, breadcrumb] = workshopJsonLd({ ...service, h1: "Подарите картину, написанную вами" });
    expect(serviceData?.["name"]).toBe("Подарите картину, написанную вами");
    expect(JSON.stringify(breadcrumb)).toContain("Подарите картину, написанную вами");
  });
});

describe("картинка превью", () => {
  it("og:image и twitter:image — абсолютные адреса на каноническом домене", () => {
    const head = pageHead({ title: "t", description: "d", path: "/", image: { path: workshopImagePath({ slug: "dlya-interera", image: null }), alt: "a" } });
    expect(head.meta).toContainEqual({ property: "og:image", content: `${site}/og/workshop.jpg` });
    expect(head.meta).toContainEqual({ name: "twitter:image", content: `${site}/og/workshop.jpg` });
    expect(head.meta).toContainEqual({ name: "twitter:card", content: "summary_large_image" });
  });

  it("своя картина мастер-класса отдаётся с адреса сайта, а не из хранилища", () => {
    expect(workshopImagePath({ slug: "dlya-interera", image: "https://storage.example/signed?token=1" })).toBe("/og/workshops/dlya-interera");
  });

  it("страница 404 закрыта от индексации, но ссылки с неё доступны", () => {
    expect(notFoundHead().meta).toContainEqual({ name: "robots", content: "noindex, follow" });
  });
});
