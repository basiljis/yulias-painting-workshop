type ScheduledGroup = { date: string; secondDate?: string | null; seatsLeft: number };

export function sessionsOnDate<T extends ScheduledGroup>(sessions: T[], date: string): T[] {
  return sessions.filter((session) => session.date === date || session.secondDate === date);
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