import { z } from "zod";
import { workshopGoals } from "@/lib/workshop-schema";

const priceInput = z.object({ goal: z.enum(workshopGoals), participantCount: z.number().int().min(1).max(5) });

export function estimateWorkshopPrice(goal: string, participantCount: number) {
  const input = priceInput.parse({ goal, participantCount });
  return 35000 + (input.participantCount - 1) * 10000;
}

export function formatWorkshopPrice(amount: number) {
  return new Intl.NumberFormat("ru-RU").format(amount) + " ₽";
}