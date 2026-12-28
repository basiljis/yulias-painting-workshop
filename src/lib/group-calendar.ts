type ScheduledGroup = { date: string; secondDate?: string | null; seatsLeft: number };

export function sessionsOnDate<T extends ScheduledGroup>(sessions: T[], date: string): T[] {
  return sessions.filter((session) => session.date === date || session.secondDate === date);
}

/** Before choosing a date, every upcoming group is available to inspect. */
export function visibleGroupSessions<T extends ScheduledGroup>(sessions: T[], date: string): T[] {
  return date ? sessionsOnDate(sessions, date) : sessions;
}

/** A full day stays inspectable; a mixed day is available if any session has seats. */
export function groupDateStatus(sessions: ScheduledGroup[], date: string) {
  const groups = sessionsOnDate(sessions, date);
  if (!groups.length) return "empty";
  return groups.some((group) => group.seatsLeft > 0) ? "available" : "full";
}

export function groupLast<T extends { goal: string }>(types: T[], goal: string): T[] {
  return [...types.filter((type) => type.goal !== goal), ...types.filter((type) => type.goal === goal)];
}
/** Запись в группу закрывается после первого дня, но карточка видна до последнего. */
export function groupBookingOpen(firstDate: string, today: string) {
  return firstDate >= today;
}

/** Сохраняет выбранное в афише число участников в пределах общего размера группы. */
export function groupTicketCount(value: number, capacity: number) {
  return Number.isInteger(value) ? Math.max(1, Math.min(capacity, value)) : 1;
}
