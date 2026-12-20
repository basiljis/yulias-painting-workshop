export const requestStatuses = ["new", "confirmed", "done", "cancelled"] as const;

const labels: Record<string, string> = {
  new: "Новая",
  confirmed: "Подтверждена",
  done: "Завершена",
  cancelled: "Отменена",
};

export function requestStatusLabel(status: string) {
  return labels[status] ?? status;
}

/** Отменить можно только запись, которая ещё не состоялась и не отменена. */
export function canCancelRequest(status: string) {
  return status === "new" || status === "confirmed";
}
