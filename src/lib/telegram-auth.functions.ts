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

/** Сведения о боте и текущем адресе приёма сообщений — только администратору. */
export const getTelegramSetup = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const role = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (role.error || role.data !== true) throw new Error("Forbidden");
    const { botUsername, callTelegram, telegramToken } = await import("@/lib/telegram.server");
    if (!telegramToken()) return { enabled: false, username: "", webhookUrl: "" };
    const [username, info] = await Promise.all([botUsername(), callTelegram("getWebhookInfo", {})]);
    const result = info.result as { url?: string } | undefined;
    return { enabled: true, username, webhookUrl: result?.url ?? "" };
  });

/** Подключает приём сообщений только после появления новой версии на основном сайте. */
export const activateTelegram = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const role = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (role.error || role.data !== true) throw new Error("Forbidden");
    const { currentSiteOrigin } = await import("@/lib/site-url.server");
    const url = `${currentSiteOrigin()}/api/public/telegram-webhook`;
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
      const data = await response.json().catch(() => null) as { service?: string } | null;
      if (!response.ok || data?.service !== "workshop-telegram") {
        return { ok: false as const, message: "Сначала разместите новую версию сайта на Timeweb, затем нажмите «Активировать Telegram» ещё раз." };
      }
    } catch {
      return { ok: false as const, message: "Основной сайт сейчас недоступен. Проверьте размещение на Timeweb и попробуйте ещё раз." };
    }
    const { callTelegram, telegramToken, telegramWebhookSecret } = await import("@/lib/telegram.server");
    const result = await callTelegram("setWebhook", {
      url, secret_token: telegramWebhookSecret(telegramToken()), allowed_updates: ["message", "callback_query"],
    });
    return result.ok ? { ok: true as const, message: "Telegram активирован. Привяжите его в настройках своего кабинета, чтобы получать уведомления." }
      : { ok: false as const, message: "Telegram не удалось активировать. Проверьте подключение бота и попробуйте ещё раз." };
  });
