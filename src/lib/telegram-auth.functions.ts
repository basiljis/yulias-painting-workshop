import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { finishTelegramSchema } from "@/lib/telegram-auth";

/** Показывать ли кнопку Telegram: бот подключён, если задан его токен. */
export const getTelegramEnabled = createServerFn({ method: "GET" }).handler(async () => {
  const { telegramToken } = await import("@/lib/telegram.server");
  return { enabled: Boolean(telegramToken()) };
});

/** Начало входа или регистрации через Telegram: ссылка на бота и секрет для этого браузера. */
export const startTelegramLogin = createServerFn({ method: "POST" }).handler(async () => {
  const { startTelegramFlow } = await import("@/lib/telegram-auth.server");
  return startTelegramFlow("login", null);
});

/** Привязка Telegram к кабинету вошедшего человека. */
export const startTelegramLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { startTelegramFlow } = await import("@/lib/telegram-auth.server");
    return startTelegramFlow("link", context.userId);
  });

/** Опрос: подтвердил ли человек вход в Telegram. Без секрета этого браузера ответ всегда «устарело». */
export const finishTelegramLogin = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => {
    const parsed = finishTelegramSchema.safeParse(data);
    if (!parsed.success) throw new Error("Ссылка входа повреждена");
    return parsed.data;
  })
  .handler(async ({ data }) => {
    const { finishTelegramFlow } = await import("@/lib/telegram-auth.server");
    return finishTelegramFlow(data.id, data.secret);
  });
