import { format } from "date-fns";
import { ru } from "date-fns/locale";

export function formatGroupDate(date: string) {
  return format(new Date(`${date}T12:00:00`), "d MMMM yyyy, EEEE", { locale: ru });
}

export function formatGroupDates(date: string, secondDate?: string | null) {
  const first = formatGroupDate(date);
  return secondDate ? `${first} · второй день: ${formatGroupDate(secondDate)}` : first;
}

/** Размер группы для посетителя: сколько человек в ней всего, без числа свободных мест. */
export function groupSizeLabel(capacity: number) {
  const tens = capacity % 100;
  const ones = capacity % 10;
  const word = tens >= 11 && tens <= 14 ? "человек" : ones >= 2 && ones <= 4 ? "человека" : "человек";
  return capacity === 1 ? "Занятие для одного человека" : `В группе всего ${capacity} ${word}`;
}

/** Есть ли запись в группу: посетителю сообщается только это, без числа оставшихся мест. */
export function groupAvailabilityLabel(group: { capacity: number; seatsLeft: number; bookingOpen?: boolean }) {
  if (group.bookingOpen === false) return "Занятие уже началось";
  return group.seatsLeft > 0 ? groupSizeLabel(group.capacity) : "Все места заняты";
}
