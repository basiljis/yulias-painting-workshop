import { afterEach, describe, expect, it } from "vitest";

import { pageHead, workshopJsonLd, workshopPath } from "@/lib/seo";
import { normalizeSiteOrigin, siteOrigin, siteUrl } from "@/lib/site-url";

afterEach(() => { delete process.env["PUBLIC_SITE_URL"]; });

describe("канонический адрес сайта", () => {
  it("по умолчанию — prosetskaya.pro", () => {
    expect(siteOrigin()).toBe("https://prosetskaya.pro");
    expect(siteUrl("/sitemap.xml")).toBe("https://prosetskaya.pro/sitemap.xml");
  });

  it("берётся из PUBLIC_SITE_URL", () => {
    process.env["PUBLIC_SITE_URL"] = "https://example.art/";
    expect(siteOrigin()).toBe("https://example.art");
  });

  it("технические домены и небезопасные адреса отклоняются", () => {
    for (const value of ["https://yulias-painting-workshop.lovable.app", "https://id-preview--x.lovable.app", "http://prosetskaya.pro", "https://localhost", "https://prosetskaya.pro/path", "not a url", ""]) {
      expect(normalizeSiteOrigin(value)).toBeNull();
      process.env["PUBLIC_SITE_URL"] = value;
      expect(siteOrigin()).toBe("https://prosetskaya.pro");
    }
  });

  it("canonical, og:url и JSON-LD используют канонический домен", () => {
    const head = pageHead({ title: "t", description: "d", path: workshopPath("Для себя"), jsonLd: workshopJsonLd({ goal: "Для себя", description: "d", price: 35000 }) });
    const url = "https://prosetskaya.pro/workshops/%D0%94%D0%BB%D1%8F%20%D1%81%D0%B5%D0%B1%D1%8F";
    expect(head.links).toEqual([{ rel: "canonical", href: url }]);
    expect(head.meta).toContainEqual({ property: "og:url", content: url });
    const text = JSON.stringify(head);
    expect(text).toContain(url);
    expect(text).not.toContain("lovable.app");
  });
});
