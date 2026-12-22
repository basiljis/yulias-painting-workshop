import { format } from "date-fns";
import { ru } from "date-fns/locale";

export function formatGroupDate(date: string) {
  return format(new Date(`${date}T12:00:00`), "d MMMM yyyy, EEEE", { locale: ru });
}

export function formatGroupDates(date: string, secondDate?: string | null) {
  const first = formatGroupDate(date);
  return secondDate ? `${first} · второй день: ${formatGroupDate(secondDate)}` : first;
}
