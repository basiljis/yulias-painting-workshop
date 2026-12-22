import { timingSafeEqual } from "node:crypto";

import { createFileRoute } from "@tanstack/react-router";

/**
 * Сюда Telegram присылает сообщения и нажатия кнопок бота. Запрос принимается только с секретом,
 * который сайт сам передал Telegram; ответ бота уходит телом ответа.
 */
export const Route = createFileRoute("/api/public/telegram-webhook")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { telegramToken, telegramWebhookSecret } = await import("@/lib/telegram.server");
        const token = telegramToken();
        if (!token) return new Response("Not configured", { status: 503 });
        const given = Buffer.from(request.headers.get("X-Telegram-Bot-Api-Secret-Token") ?? "");
        const expected = Buffer.from(telegramWebhookSecret(token));
        if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
          return new Response("Unauthorized", { status: 401 });
        }
        const update = await request.json().catch(() => null);
        if (!update || typeof update !== "object") return new Response("Bad request", { status: 400 });
        try {
          const { handleTelegramUpdate } = await import("@/lib/telegram-auth.server");
          const reply = await handleTelegramUpdate(update);
          return reply ? Response.json(reply) : new Response("ok");
        } catch (error) {
          // 200, чтобы Telegram не повторял одно и то же сообщение бесконечно.
          console.error(`[Telegram webhook] failed: ${error instanceof Error ? error.message : "unknown error"}`);
          return new Response("ok");
        }
      },
    },
  },
});
