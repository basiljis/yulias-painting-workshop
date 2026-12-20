import { z } from "zod";
import { groupGoal, workshopGoals } from "@/lib/workshop-schema";

/** Цена за участника, пока администратор не задал другую. */
export const defaultPricePerPerson = 35000;

const priceInput = z.object({
  goal: z.enum(workshopGoals),
  participantCount: z.number().int().min(1).max(5),
  pricePerPerson: z.number().int().min(1),
});

/** Предварительная стоимость: цена за участника × число участников. */
export function estimateWorkshopPrice(goal: string, participantCount: number, pricePerPerson = defaultPricePerPerson) {
  const input = priceInput.parse({ goal, participantCount, pricePerPerson });
  return input.pricePerPerson * input.participantCount;
}

export function formatWorkshopPrice(amount: number) {
  return new Intl.NumberFormat("ru-RU").format(amount) + " ₽";
}

export function workshopCardPrice(pricePerPerson = defaultPricePerPerson) {
  return `От ${formatWorkshopPrice(pricePerPerson)} за участника`;
}

export function workshopCardCapacity(goal: string) {
  return goal === groupGoal ? "Группа из 5 человек" : "Рассчитано на 1–5 человек";
}
