import { certificateGoal, duoGoal, individualGoal } from "@/lib/workshop-schema";

export function workshopTicketLimits(goal: string, maxParticipants: number) {
  if (goal === individualGoal) return { min: 1, max: 1 };
  if (goal === duoGoal) return { min: 2, max: 2 };
  return { min: 1, max: Math.max(1, Math.min(goal === certificateGoal ? 2 : 20, maxParticipants)) };
}

export function workshopTicketCount(goal: string, maxParticipants: number, count: number) {
  const { min, max } = workshopTicketLimits(goal, maxParticipants);
  return Math.max(min, Math.min(max, Number.isInteger(count) ? count : min));
}