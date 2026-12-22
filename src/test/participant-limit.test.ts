import { describe, expect, it } from "vitest";

import { matchesText } from "@/lib/list-filters";
import { buildWorkshopTypes, capacityTextFor, participantLimitProblem } from "@/lib/workshop-types";

describe("максимум участников в заявке", () => {
  it("пропускает число в пределах, заданных администратором", () => {
    expect(participantLimitProblem(1, 8)).toBe("");
    expect(participantLimitProblem(8, 8)).toBe("");
  });
  it("не пропускает больше предела и нецелые значения", () => {
    expect(participantLimitProblem(9, 8)).toBe("Укажите от 1 до 8 участников");
    expect(participantLimitProblem(0, 8)).not.toBe("");
    expect(participantLimitProblem(2, 1)).toBe("Этот мастер-класс рассчитан на одного участника");
  });
  it("без значения из базы действует пять участников", () => {
    const row = { goal: "Тест", note: "", description: "о", details: "д", steps: "", sort_order: 1, capacity_text: "1", price_rub: null, image_path: null, tags: [] };
    expect(buildWorkshopTypes([row], 35000, new Map())[0]?.maxParticipants).toBe(5);
    expect(buildWorkshopTypes([{ ...row, max_participants: 12 }], 35000, new Map())[0]?.maxParticipants).toBe(12);
  });
  it("подпись в карточке следует за числом", () => {
    expect(capacityTextFor(1)).toBe("Рассчитано на 1 человека");
    expect(capacityTextFor(7)).toBe("Рассчитано на 1–7 человек");
  });
});

describe("поиск по спискам", () => {
  it("ищет каждое слово в любом из полей, без учёта регистра и «ё»", () => {
    expect(matchesText(["Анна Орлова", "anna@example.com"], "орлова anna")).toBe(true);
    expect(matchesText(["Тёплый вечер"], "теплый")).toBe(true);
    expect(matchesText(["Анна"], "пётр")).toBe(false);
    expect(matchesText([null, undefined], "")).toBe(true);
  });
});
