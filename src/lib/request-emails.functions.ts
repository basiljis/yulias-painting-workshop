import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Письмо о новом статусе записи. Вызывается после того, как браузер изменил статус: заявку
 * читаем от имени вызывающего, поэтому письмо может вызвать только её владелец или администратор.
 */
export const notifyRequestStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ requestId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: row } = await context.supabase.from("workshop_requests").select("id, user_id").eq("id", data.requestId).maybeSingle();
    if (!row) return { ok: false as const };
    const { sendRequestStatusEmail } = await import("@/lib/request-emails.server");
    await sendRequestStatusEmail(row.id, { cancelledByParticipant: row.user_id === context.userId });
    return { ok: true as const };
  });

/** Письмо участнику об оплате, которую администратор отметил вручную. */
export const notifyPaymentRecorded = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ paymentId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: row } = await context.supabase.from("workshop_payments").select("id").eq("id", data.paymentId).maybeSingle();
    if (!row) return { ok: false as const };
    const { sendPaymentReceivedEmail } = await import("@/lib/request-emails.server");
    await sendPaymentReceivedEmail(row.id);
    return { ok: true as const };
  });
