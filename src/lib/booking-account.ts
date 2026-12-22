import { z } from "zod";

import { signupSchema } from "@/lib/auth-email-schema";

/** Почта и пароль кабинета, которые человек вводит прямо в заявке. */
export const bookingAccountSchema = signupSchema.pick({ email: true, password: true });
export type BookingAccount = z.infer<typeof bookingAccountSchema>;

export const identityRequiredMessage =
  "Чтобы следить за записью и получить ссылку на оплату, укажите почту и пароль или подтвердите личность через Telegram.";

type OwnBooking = { group_session_id: string | null; booking_date: string | null; status: string; participant_count: number | null };

/**
 * Есть ли у человека действующая запись на ту же группу или ту же дату.
 * Отменённые записи не считаются: место по ним уже свободно.
 */
export function findRepeatBooking(existing: OwnBooking[], next: { groupSessionId: string; bookingDate: string }) {
  const active = existing.filter((request) => request.status !== "cancelled");
  if (next.groupSessionId) {
    const match = active.find((request) => request.group_session_id === next.groupSessionId);
    return match ? { kind: "group" as const, seats: match.participant_count ?? 1 } : null;
  }
  if (next.bookingDate && active.some((request) => request.booking_date === next.bookingDate)) return { kind: "date" as const };
  return null;
}

export function repeatBookingMessage(repeat: { kind: "group"; seats: number } | { kind: "date" }) {
  return repeat.kind === "group"
    ? `Вы уже записаны в эту группу — мест в вашей заявке: ${repeat.seats}. Отправить ещё одну заявку на эту же дату?`
    : "Вы уже записаны на эту дату — запись есть в личном кабинете. Для ещё одной встречи выберите другую дату.";
}
