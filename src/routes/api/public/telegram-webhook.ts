import { timingSafeEqual } from "node:crypto";

import { createFileRoute } from "@tanstack/react-router";
import { telegramUpdateSchema } from "@/lib/telegram-auth";

/**
 * Сюда Telegram присылает сообщения и нажатия кнопок бота. Запрос принимается только с секретом,
 * который сайт сам передал Telegram; ответ бота уходит телом ответа.
 */
export const Route = createFileRoute("/api/public/telegram-webhook")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: () => Response.json({ service: "workshop-telegram" }, { headers: { "Cache-Control": "no-store" } }),
      POST: async ({ request }) => {
        const { telegramToken, telegramWebhookSecret } = await import("@/lib/telegram.server");
        const token = telegramToken();
        if (!token) return new Response("Not configured", { status: 503 });
        const given = Buffer.from(request.headers.get("X-Telegram-Bot-Api-Secret-Token") ?? "");
        const expected = Buffer.from(telegramWebhookSecret(token));
        if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
          return new Response("Unauthorized", { status: 401 });
        }
        const parsed = telegramUpdateSchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return new Response("Bad request", { status: 400 });
        try {
          const { handleTelegramUpdate } = await import("@/lib/telegram-auth.server");
          const reply = await handleTelegramUpdate(parsed.data);
          return reply ? Response.json(reply) : new Response("ok");
        } catch (error) {
          // Ошибка сервера: Telegram повторит доставку; состояния входа меняются условно, не дважды.
          console.error(`[Telegram webhook] failed: ${error instanceof Error ? error.name : "unknown error"}`);
          return new Response("Retry later", { status: 500 });
        }
      },
    },
  },
});
