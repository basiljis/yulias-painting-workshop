import { describe, expect, it } from "vitest";
import { workshopTicketCount, workshopTicketLimits } from "@/lib/workshop-tickets";
import { estimateWorkshopPrice } from "@/lib/workshop-pricing";

describe("Билеты с карточки мастер-класса", () => {
  it("индивидуальное занятие допускает только одного", () => {
    expect(workshopTicketCount("Индивидуальное занятие", 1, 2)).toBe(1);
  });
  it("встреча для двоих сохраняет двух участников", () => {
    expect(workshopTicketCount("Творческая встреча для двоих", 2, 1)).toBe(2);
  });
  it("сертификат допускает одного или двоих", () => {
    expect(workshopTicketLimits("Подарочный сертификат", 5)).toEqual({ min: 1, max: 2 });
    expect(workshopTicketCount("Подарочный сертификат", 2, 3)).toBe(2);
  });
  it("количество ограничено максимумом администратора", () => {
    expect(workshopTicketCount("Записаться в группу", 3, 4)).toBe(3);
  });
  it("сумма двух билетов равна двум ценам за участника", () => {
    const count = workshopTicketCount("Подарочный сертификат", 2, 2);
    expect(estimateWorkshopPrice("Подарочный сертификат", count, 35000)).toBe(70000);
  });
});