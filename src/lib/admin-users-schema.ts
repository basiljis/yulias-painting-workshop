import { z } from "zod";

import { isTelegramEmail } from "@/lib/telegram-auth";

/** Ручное добавление пользователя администратором. Пустой пароль — человек задаст его сам по ссылке из письма. */
export const createUserSchema = z.object({
  name: z.string().trim().min(1, "Укажите имя").max(120),
  email: z.string().trim().toLowerCase().email("Укажите корректную почту").max(254)
    .refine((value) => !isTelegramEmail(value), "Укажите корректную почту"),
  contact: z.string().trim().max(200).default(""),
  password: z.union([
    z.literal(""),
    z.string().min(8, "Пароль должен быть не короче 8 символов.").max(72, "Пароль слишком длинный."),
  ]).default(""),
  isAdmin: z.boolean().default(false),
});

export const setAdminSchema = z.object({ userId: z.string().uuid(), isAdmin: z.boolean() });

export type AdminUser = {
  id: string;
  email: string;
  name: string;
  contact: string;
  /** Имя пользователя в Telegram, «Telegram» без имени или пустая строка, если Telegram не привязан. */
  telegram: string;
  createdAt: string;
  lastSignInAt: string | null;
  confirmed: boolean;
  isAdmin: boolean;
  requestCount: number;
};

function day(value: string | null) {
  return value ? new Date(value).toLocaleDateString("ru-RU", { timeZone: "Europe/Moscow" }) : "";
}

export const userExportHeader = ["Имя", "Почта", "Контакт", "Роль", "Почта подтверждена", "Зарегистрирован", "Последний вход", "Заявок", "Telegram"] as const;

/** Строка выгрузки в Excel: тот же порядок, что и в заголовке. */
export function userExportRow(user: AdminUser): [string, string, string, string, string, string, string, number, string] {
  return [
    user.name, user.email, user.contact === user.email ? "" : user.contact,
    user.isAdmin ? "Администратор" : "Участник", user.confirmed ? "Да" : "Нет",
    day(user.createdAt), day(user.lastSignInAt), user.requestCount, user.telegram,
  ];
}

/** Администратор не может снять роль с самого себя — иначе панель может остаться без администратора. */
export function canChangeAdmin(callerId: string, targetId: string, isAdmin: boolean) {
  return isAdmin || callerId !== targetId;
}
