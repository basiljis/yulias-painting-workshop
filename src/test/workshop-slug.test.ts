import { describe, expect, it } from "vitest";

import { resolveWorkshopAddress, workshopSlug } from "@/lib/workshop-slug";

const types = [
  { goal: "Картина в подарок", slug: "kartina-v-podarok" },
  { goal: "Для интерьера", slug: "dlya-interera" },
];

describe("адреса мастер-классов", () => {
  it("название превращается в латинский адрес со строчными буквами и дефисами", () => {
    expect(workshopSlug("Картина в подарок")).toBe("kartina-v-podarok");
    expect(workshopSlug("Мастер-класс в подарок")).toBe("master-klass-v-podarok");
    expect(workshopSlug("Для себя и вдохновения")).toBe("dlya-sebya-i-vdokhnoveniya");
    expect(workshopSlug("  Ёж & Щука — 2026! ")).toBe("ezh-shchuka-2026");
    expect(workshopSlug("???")).toBe("workshop");
  });

  it("новый адрес открывает страницу", () => {
    expect(resolveWorkshopAddress(types, "kartina-v-podarok")).toEqual({ kind: "page", slug: "kartina-v-podarok" });
  });

  it("прежний кириллический адрес переадресуется на новый", () => {
    expect(resolveWorkshopAddress(types, "Картина в подарок")).toEqual({ kind: "redirect", slug: "kartina-v-podarok" });
  });

  it("неизвестный адрес не найден", () => {
    expect(resolveWorkshopAddress(types, "net-takogo")).toEqual({ kind: "missing" });
    expect(resolveWorkshopAddress(types, "Kartina-V-Podarok")).toEqual({ kind: "missing" });
  });
});
