import { z } from "zod";
import { groupGoal, workshopGoals } from "@/lib/workshop-schema";

const priceInput = z.object({ goal: z.enum(workshopGoals), participantCount: z.number().int().min(1).max(5) });

/** Единый предварительный тариф для персональных и групповых мастер-классов. */
export function estimateWorkshopPrice(goal: string, participantCount: number) {
  const input = priceInput.parse({ goal, participantCount });
  return 35000 * input.participantCount;
}

export function formatWorkshopPrice(amount: number) {
  return new Intl.NumberFormat("ru-RU").format(amount) + " ₽";
}

export function workshopCardPrice(goal: string) {
  return "От 35 000 ₽ за участника";
}

export function workshopCardCapacity(goal: string) {
  return goal === groupGoal ? "Группа из 5 человек" : "Рассчитано на 1–5 человек";
}
