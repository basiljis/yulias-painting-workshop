import { groupGoal, isSimplifiedGoal } from "@/lib/workshop-schema";

export const workshopSteps = ["Формат", "Участие", "Образ", "Дата", "Контакты"];

export function showGroupFields(participants: string) {
  return participants !== "Индивидуально";
}

/**
 * Номера экранов заявки. В группе тема и материалы заданы заранее; в основных форматах
 * замысел и референсы участник сообщает в кабинете после подтверждения — экранов три.
 */
export function workshopStepIds(goal: string) {
  return !goal || goal === groupGoal || isSimplifiedGoal(goal) ? [1, 4, 5] : [1, 2, 3, 4, 5];
}

/** На странице мастер-класса формат уже выбран: сразу следующий экран. */
export function workshopInitialStep(goal?: string) {
  return goal ? (workshopStepIds(goal)[1] ?? 2) : 1;
}

export function workshopStepLabel(goal: string, step: number) {
  if (goal === groupGoal && step === 4) return "Тема и дата";
  if (step === 4) return "Дни и размер";
  return workshopSteps[step - 1] ?? "";
}
