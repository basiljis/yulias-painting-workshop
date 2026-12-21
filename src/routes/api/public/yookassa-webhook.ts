import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { syncProviderPayment } from "@/lib/payments.server";

const notification = z.object({ object: z.object({ id: z.string().min(1).max(100) }) });

/**
 * Уведомления ЮKassa не подписаны, поэтому телу запроса доверять нельзя: из него берётся только
 * номер платежа, а состояние и сумма запрашиваются у ЮKassa нашим ключом. Чужой или выдуманный
 * номер ничего не меняет.
 */
export const Route = createFileRoute("/api/public/yookassa-webhook")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = notification.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return new Response("Bad request", { status: 400 });
        await syncProviderPayment(parsed.data.object.id);
        return new Response("ok");
      },
    },
  },
});
