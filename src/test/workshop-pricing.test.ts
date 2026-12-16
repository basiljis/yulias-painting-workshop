import { describe, expect, it } from "vitest";
import { estimateWorkshopPrice } from "@/lib/workshop-pricing";
import { workshopGoals } from "@/lib/workshop-schema";

describe("Стоимость мастер-класса", () => {
  it.each(workshopGoals)("каждый сценарий «%s» стоит от 35 000 ₽ за одного", (goal) => {
    expect(estimateWorkshopPrice(goal, 1)).toBe(35000);
  });
  it.each([[2, 70000], [3, 105000], [4, 140000], [5, 175000]])("%i участников стоят %i ₽", (count, price) => {
    expect(estimateWorkshopPrice("Для интерьера", count ?? 1)).toBe(price);
  });
  it("не считает цену для группы больше пяти", () => {
    expect(() => estimateWorkshopPrice("Для интерьера", 6)).toThrow();
  });
});