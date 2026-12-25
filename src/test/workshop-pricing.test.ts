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
  it("не считает цену больше чем для двадцати участников", () => {
    expect(() => estimateWorkshopPrice("Для интерьера", 21)).toThrow();
  });
});
it.each([[1, 35000], [2, 70000], [5, 175000]])("%i мест в группе стоят %i ₽", (count, price) => {
  expect(estimateWorkshopPrice("Записаться в группу", count ?? 1)).toBe(price);
});

it("цена за участника, заданная администратором, умножается на число участников", () => {
  expect(estimateWorkshopPrice("Для интерьера", 2, 40000)).toBe(80000);
  expect(estimateWorkshopPrice("Записаться в группу", 3, 28000)).toBe(84000);
});

it("считает цену нового типа, созданного администратором", () => {
  expect(estimateWorkshopPrice("Акварельный скетч", 2, 40000)).toBe(80000);
});


it.each(workshopGoals.filter((goal) => goal !== "Записаться в группу"))("меньшая картина «%s» стоит половину цены", (goal) => {
  expect(estimateWorkshopPrice(goal, 1, 35000, "small")).toBe(17500);
});
it("половина стоимости применяется к каждому участнику семьи и команды", () => {
  expect(estimateWorkshopPrice("Для интерьера", 4, 40000, "small")).toBe(80000);
});
it("размер не меняет цену группы с заданной темой", () => {
  expect(estimateWorkshopPrice("Записаться в группу", 2, 35000, "small")).toBe(70000);
});
