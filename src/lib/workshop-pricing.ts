import { z } from "zod";
import { groupGoal } from "@/lib/workshop-schema";

/** Цена за участника, пока администратор не задал другую. */
export const defaultPricePerPerson = 35000;

const priceInput = z.object({
  goal: z.string().min(1),
  participantCount: z.number().int().min(1).max(20),
  pricePerPerson: z.number().int().min(1),
  paintingSize: z.enum(["standard", "small"]),
});

/** Меньшая картина стоит вдвое меньше; расписание групп не меняется. */
export function estimateWorkshopPrice(goal: string, participantCount: number, pricePerPerson = defaultPricePerPerson, paintingSize: "standard" | "small" = "standard") {
  const input = priceInput.parse({ goal, participantCount, pricePerPerson, paintingSize });
  return input.pricePerPerson * input.participantCount * (input.goal !== groupGoal && input.paintingSize === "small" ? 0.5 : 1);
}

export function formatWorkshopPrice(amount: number) {
  return new Intl.NumberFormat("ru-RU").format(amount) + " ₽";
}

export function workshopCardPrice(pricePerPerson = defaultPricePerPerson) {
  return `От ${formatWorkshopPrice(pricePerPerson)} за участника`;
}

export function workshopCardCapacity(goal: string) {
  return goal === groupGoal ? "Небольшая группа" : goal === "Индивидуальное занятие" ? "Для одного человека" : goal === "Творческая встреча для двоих" ? "Для двоих" : goal === "Подарочный сертификат" ? "На одного или двоих" : "Рассчитано на 1–5 человек";
}

