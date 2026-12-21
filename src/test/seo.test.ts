import { afterEach, describe, expect, it } from "vitest";

import { organizationJsonLd, pageHead, personJsonLd, serviceJsonLd, socialProfiles, workshopJsonLd, workshopPath } from "@/lib/seo";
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
});
