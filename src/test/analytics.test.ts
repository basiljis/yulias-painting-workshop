import { describe, expect, it } from "vitest";

import { analyticsEvents, cleanEventParams, messengerChannel, privateAnalyticsPage } from "@/lib/analytics";

describe("события аналитики", () => {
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
