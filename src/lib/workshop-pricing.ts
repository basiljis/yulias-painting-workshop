import { z } from "zod";
import { groupGoal, workshopGoals } from "@/lib/workshop-schema";

const priceInput = z.object({ goal: z.enum(workshopGoals), participantCount: z.number().int().min(1).max(5) });

/** Предварительная стоимость; для записи в группу цены нет — её сообщает Юлия. */
export function estimateWorkshopPrice(goal: string, participantCount: number) {
  const input = priceInput.parse({ goal, participantCount });
  if (input.goal === groupGoal) return null;
  return 35000 * input.participantCount;
}

export function formatWorkshopPrice(amount: number) {
  return new Intl.NumberFormat("ru-RU").format(amount) + " ₽";
}

export function workshopCardPrice(goal: string) {
  return goal === groupGoal ? "Стоимость сообщит Юлия" : "От 35 000 ₽ за участника";
}

export function workshopCardCapacity(goal: string) {
  return goal === groupGoal ? "Группа из 5 человек" : "Рассчитано на 1–5 человек";
}
