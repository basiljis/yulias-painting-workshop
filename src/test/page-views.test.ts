import { describe, expect, it } from "vitest";
import { deviceForWidth, isBotUserAgent, isCountedPath, isPreviewHost, pageViewSchema } from "@/lib/page-view-schema";

describe("Статистика посещений", () => {
  it("считает открытые страницы и пропускает кабинеты и вход", () => {
    expect(isCountedPath("/")).toBe(true);
    expect(isCountedPath("/rules")).toBe(true);
    for (const path of ["/admin", "/account", "/auth", "/reset-password", "/admin/x"]) expect(isCountedPath(path)).toBe(false);
  });
  it("не считает предпросмотр в редакторе, но считает опубликованный сайт и свой домен", () => {
    expect(isPreviewHost("id-preview--67b7ac51-0691-4702-aa04-9c870bad1b24.lovable.app")).toBe(true);
    expect(isPreviewHost("id-preview-6--67b7ac51-0691-4702-aa04-9c870bad1b24.lovable.app")).toBe(true);
    expect(isPreviewHost("67b7ac51.lovableproject.com")).toBe(true);
    expect(isPreviewHost("yulias-painting-workshop.lovable.app")).toBe(false);
    expect(isPreviewHost("prosetskaya.art")).toBe(false);
  });
  it("не считает роботов", () => {
    expect(isBotUserAgent("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
    expect(isBotUserAgent("")).toBe(true);
    expect(isBotUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1")).toBe(false);
  });
  it("принимает только путь страницы, без параметров и чужих данных", () => {
    const base = { referrerHost: "", device: "mobile", visitId: "3f2c1b7e-8a4d-4e1f-9b6a-2d5c7e9f0a1b" };
    expect(pageViewSchema.safeParse({ ...base, path: "/rules" }).success).toBe(true);
    expect(pageViewSchema.safeParse({ ...base, path: "/?email=a@b.ru" }).success).toBe(false);
    expect(pageViewSchema.safeParse({ ...base, path: "rules" }).success).toBe(false);
    expect(pageViewSchema.safeParse({ ...base, path: "/", device: "tv" }).success).toBe(false);
  });
  it("определяет устройство по ширине экрана", () => {
    expect([deviceForWidth(390), deviceForWidth(820), deviceForWidth(1280)]).toEqual(["mobile", "tablet", "desktop"]);
  });
});
