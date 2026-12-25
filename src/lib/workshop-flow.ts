import { groupGoal } from "@/lib/workshop-schema";

export const workshopSteps = ["Замысел", "Участие", "Образ", "Дата", "Контакты"];

export function showGroupFields(participants: string) {
  return participants !== "Индивидуально";
}

/** Номера экранов заявки: в группе тема и материалы заданы заранее, поэтому экранов три. */
export function workshopStepIds(goal: string) {
  return goal === groupGoal ? [1, 4, 5] : [1, 2, 3, 4, 5];
}

/** На странице мастер-класса замысел уже выбран: сразу следующий экран. */
export function workshopInitialStep(goal?: string) {
  return goal ? (goal === groupGoal ? 4 : 2) : 1;
}

export function workshopStepLabel(goal: string, step: number) {
  if (goal === groupGoal && step === 4) return "Тема и дата";
  if (step === 4) return "Дни и размер";
  return workshopSteps[step - 1] ?? "";
}
