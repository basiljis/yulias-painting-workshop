/** Длительность одного дня зависит от выбранного формата занятия. */
export function workshopHoursPerDay(days: number) {
  if (days === 1) return 6;
  if (days === 2) return 3.5;
  throw new Error("Выберите 1 или 2 дня");
}

export function workshopDurationLabel(days: number) {
  const hours = workshopHoursPerDay(days).toLocaleString("ru-RU");
  return days === 1
    ? `1 день · около ${hours} часов с перерывами на кофе и еду`
    : `2 дня · примерно по ${hours} часа с кофе и перекусом`;
}

export const workshopDurationOptions = "1 день — около 6 часов; 2 дня — примерно по 3,5 часа. С перерывами на кофе и еду.";

/** Пустая дата означает личное согласование, выбранная должна быть открыта Юлией. */
export function workshopDateProblem(date: string, availableDates: readonly string[]) {
  return !date || availableDates.includes(date) ? "" : "Эта дата больше недоступна. Выберите другую или согласуйте даты с Юлией.";
}