import { describe, expect, it, vi } from "vitest";

import { analyticsEvents, cleanEventParams, messengerChannel, privateAnalyticsPage } from "@/lib/analytics";
import { googleAnalyticsAllowed, initializeGoogleAnalytics } from "@/lib/google-analytics";

describe("события аналитики", () => {
  it("включает Google только с согласием на открытой странице без параметров", () => {
    expect(googleAnalyticsAllowed("granted", "/contacts")).toBe(true);
    expect(googleAnalyticsAllowed(null, "/")).toBe(false);
    expect(googleAnalyticsAllowed("denied", "/")).toBe(false);
    for (const path of ["/auth", "/reset-password", "/account", "/admin", "/pay/abc"]) expect(googleAnalyticsAllowed("granted", path)).toBe(false);
    expect(googleAnalyticsAllowed("granted", "/", "?token=secret")).toBe(false);
  });
  it("повторное подключение не создаёт второй счётчик или просмотр страницы", () => {
    const target = window as Window & { gtag?: (...args: unknown[]) => void; workshopGoogleInitialized?: boolean };
    const gtag = vi.fn();
    target.gtag = gtag;
    target.workshopGoogleInitialized = false;
    initializeGoogleAnalytics();
    initializeGoogleAnalytics();
    expect(document.querySelectorAll("#workshop-google-analytics")).toHaveLength(1);
    expect(gtag.mock.calls.filter((args) => args[0] === "config")).toHaveLength(1);
    expect(gtag.mock.calls.some((args) => args[0] === "event" && args[1] === "page_view")).toBe(false);
    document.getElementById("workshop-google-analytics")?.remove();
    delete target.gtag;
    delete target.workshopGoogleInitialized;
  });
  it("содержит все восемь событий", () => {
    expect([...analyticsEvents].sort()).toEqual(["certificate_click", "cta_click", "form_start", "form_step_complete", "lead_submit", "messenger_click", "phone_click", "service_select"]);
  });
  it("не пропускает персональные данные и лишние поля", () => {
    expect(cleanEventParams({ place: "hero", service: "Картина в подарок", step: 2, name: "Анна", email: "a@b.ru", contact: "+79091565640" }))
      .toEqual({ place: "hero", service: "Картина в подарок", step: 2 });
    expect(cleanEventParams({ service: "anna@example.com" })).toEqual({});
    expect(cleanEventParams({ place: "+7 909 1565640" })).toEqual({});
    expect(cleanEventParams({ place: "https://t.me/someone" })).toEqual({});
    expect(cleanEventParams({ step: 79091565640 })).toEqual({});
  });
  it("узнаёт мессенджер по ссылке", () => {
    expect(messengerChannel("https://t.me/Pro_yuliaaa")).toBe("telegram");
    expect(messengerChannel("https://wa.me/79091565640")).toBe("whatsapp");
    expect(messengerChannel("https://www.instagram.com/x/")).toBe("instagram");
    expect(messengerChannel("/contacts")).toBeNull();
  });
  it("не отправляет события со служебных страниц", () => {
    for (const path of ["/auth", "/account", "/admin", "/pay/abc", "/reset-password"]) expect(privateAnalyticsPage.test(path)).toBe(true);
    for (const path of ["/", "/contacts", "/workshops/kartina-v-podarok"]) expect(privateAnalyticsPage.test(path)).toBe(false);
  });
});
