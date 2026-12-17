export const workshopSteps = ["Замысел", "Участие", "Образ", "Дата", "Контакты"];

export function showGroupFields(participants: string) {
  return participants !== "Индивидуально";
}