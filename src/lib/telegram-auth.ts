import { z } from "zod";

/**
 * У кабинета, созданного через Telegram, нет настоящей почты: Supabase требует адрес, поэтому
 * сервер выдаёт служебный на этом домене. На него не отправляются письма, и зарегистрироваться
 * с таким адресом через форму нельзя.
 */
export const TELEGRAM_EMAIL_DOMAIN = "telegram.prosetskaya.pro";

export function isTelegramEmail(email: string) {
  return email.trim().toLowerCase().endsWith(`@${TELEGRAM_EMAIL_DOMAIN}`);
}

/** Почта для показа человеку: служебный адрес Telegram-кабинета не показываем. */
export function visibleEmail(email: string) {
  return isTelegramEmail(email) ? "" : email;
}

const startTokenPattern = /^[A-Za-z0-9_-]{20,64}$/;

/** Код из команды «/start <код>», которую Telegram присылает при переходе по ссылке входа. */
export function parseStartToken(text: string): string | null {
  const match = /^\/start(?:@\w+)?\s+(\S+)\s*$/.exec(text.trim());
  const token = match?.[1];
  return token && startTokenPattern.test(token) ? token : null;
}

/** Ответ на кнопку под сообщением бота: подтвердить или отменить вход. */
export function parseCallback(data: string): { action: "ok" | "no"; id: string } | null {
  const match = /^(ok|no):([0-9a-f-]{36})$/.exec(data);
  const action = match?.[1];
  const id = match?.[2];
  if ((action !== "ok" && action !== "no") || !id || !z.string().uuid().safeParse(id).success) return null;
  return { action, id };
}

export function telegramDisplayName(from: { first_name?: string | undefined; last_name?: string | undefined; username?: string | undefined }) {
  const name = [from.first_name, from.last_name].filter(Boolean).join(" ").trim();
  return (name || from.username || "Участник").slice(0, 120);
}

/** Контакт для связи в профиле и заявках человека, пришедшего из Telegram. */
export function telegramContact(username: string) {
  return username ? `https://t.me/${username}` : "Telegram";
}

/** Текст письма без служебного подвала — для сообщения в Telegram. */
export function mailTextForTelegram(text: string) {
  const body = text.split("\n\nПравила посещения:")[0] ?? text;
  return body.trim().slice(0, 3500);
}

export const finishTelegramSchema = z.object({
  id: z.string().uuid(),
  secret: z.string().regex(/^[A-Za-z0-9_-]{40,64}$/),
});

/** Сколько минут действует ссылка входа. */
export const TELEGRAM_LOGIN_MINUTES = 10;

/** Только проверенные формы сообщений Telegram: числа, строки ограниченной длины и личный чат. */
const telegramUserSchema = z.object({
  id: z.number().int().positive(), first_name: z.string().max(256).optional(),
  last_name: z.string().max(256).optional(), username: z.string().regex(/^[A-Za-z0-9_]+$/).max(64).optional(),
});
export const telegramUpdateSchema = z.object({
  update_id: z.number().int(),
  message: z.object({
    text: z.string().max(4096).optional(), chat: z.object({ id: z.number().int(), type: z.string() }),
    from: telegramUserSchema.optional(),
  }).optional(),
  callback_query: z.object({
    id: z.string().max(256), data: z.string().max(64).optional(), from: telegramUserSchema,
    message: z.object({ message_id: z.number().int(), chat: z.object({ id: z.number().int(), type: z.string() }) }).optional(),
  }).optional(),
});
