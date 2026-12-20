import { ownerNoticeEmail, paymentReceivedEmail, requestReceivedEmail, requestStatusEmail, type RequestFacts } from "@/lib/email-content";
import { formatRub } from "@/lib/email-templates";
import { claimEmail, releaseEmail } from "@/lib/email-log.server";
import { paymentPlan } from "@/lib/payment-plan";
import { currentSiteOrigin } from "@/lib/site-url.server";
import { sendTimewebMail } from "@/lib/timeweb-mail.server";

const ownerMailbox = "info@prosetskaya.ru";
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function loadRequest(requestId: string) {
  const db = await admin();
  const { data } = await db.from("workshop_requests")
    .select("id, name, contact, goal, status, user_id, booking_date, participant_count, estimated_price_rub, group_sessions(session_date, theme)")
    .eq("id", requestId).maybeSingle();
  if (!data) return null;
  const facts: RequestFacts = {
    id: data.id,
    name: data.name,
    title: data.group_sessions?.theme ?? data.goal,
    date: data.group_sessions?.session_date ?? data.booking_date,
    participantCount: data.participant_count,
    priceRub: data.estimated_price_rub,
  };
  // Письмо идёт на почту аккаунта; гостю — на почту, которую он оставил как контакт.
  let recipient: string | null = null;
  if (data.user_id) {
    const { data: account } = await db.auth.admin.getUserById(data.user_id);
    recipient = account.user?.email ?? null;
  }
  if (!recipient && emailPattern.test(data.contact.trim())) recipient = data.contact.trim();
  return { row: data, facts, recipient };
}

async function loadPlan(requestId: string, status: string, totalRub: number | null) {
  const db = await admin();
  const [{ data: settings }, { data: payments }] = await Promise.all([
    db.from("payment_settings").select("prepayment_timing, prepayment_percent").maybeSingle(),
    db.from("workshop_payments").select("amount_rub").eq("request_id", requestId).eq("status", "succeeded").limit(200),
  ]);
  return paymentPlan({
    status,
    totalRub,
    paidRub: (payments ?? []).reduce((sum, payment) => sum + payment.amount_rub, 0),
    timing: settings?.prepayment_timing ?? "after_confirmation",
    prepaymentPercent: settings?.prepayment_percent ?? 50,
  });
}

/** Отправляет письмо один раз на ключ; письма никогда не ломают действие, которое их вызвало. */
async function deliver(kind: string, key: string, to: string, message: { subject: string; html: string; text: string }) {
  if (!(await claimEmail(kind, key, to))) return;
  const result = await sendTimewebMail({ to, ...message, notificationId: key });
  if (!result.sent) await releaseEmail(key);
}

/** Участнику: заявка получена. */
export async function sendRequestReceivedEmail(requestId: string) {
  try {
    const request = await loadRequest(requestId);
    if (!request?.recipient) return;
    const siteUrl = currentSiteOrigin();
    const plan = await loadPlan(requestId, request.row.status, request.row.estimated_price_rub);
    await deliver("request_received", `received-${requestId}`, request.recipient, requestReceivedEmail(request.facts, plan, siteUrl));
  } catch (error) {
    console.error(`[request emails] received failed: ${error instanceof Error ? error.message : "unknown error"}`);
  }
}

/** Участнику: запись подтверждена, отменена или состоялась. Юлии — если запись отменил сам участник. */
export async function sendRequestStatusEmail(requestId: string, options: { cancelledByParticipant: boolean }) {
  try {
    const request = await loadRequest(requestId);
    if (!request) return;
    const siteUrl = currentSiteOrigin();
    const { status } = request.row;
    // Повторное переключение статуса в течение 10 минут не порождает второе письмо.
    const bucket = Math.floor(Date.now() / 600_000);
    if (request.recipient) {
      const plan = await loadPlan(requestId, status, request.row.estimated_price_rub);
      const message = requestStatusEmail(status, request.facts, plan, siteUrl);
      if (message) await deliver(`request_${status}`, `status-${requestId}-${status}-${bucket}`, request.recipient, message);
    }
    if (status === "cancelled" && options.cancelledByParticipant) {
      await deliver("owner_cancelled", `owner-cancelled-${requestId}`, ownerMailbox, ownerNoticeEmail({
        subject: "Участник отменил запись",
        kicker: "Отмена записи",
        title: "Участник отменил запись",
        intro: `${request.facts.name} отменил(а) запись. Дата или место в группе снова свободны.`,
        rows: [["Мастер-класс", request.facts.title], ["Дата", request.facts.date ?? ""], ["Контакт", request.row.contact]],
        siteUrl,
      }));
    }
  } catch (error) {
    console.error(`[request emails] status failed: ${error instanceof Error ? error.message : "unknown error"}`);
  }
}

/** Участнику: оплата получена и сколько осталось. Юлии — о платеже, который пришёл онлайн. */
export async function sendPaymentReceivedEmail(paymentId: string) {
  try {
    const db = await admin();
    const { data: payment } = await db.from("workshop_payments")
      .select("id, request_id, amount_rub, kind, method, status").eq("id", paymentId).maybeSingle();
    if (!payment || payment.status !== "succeeded") return;
    const request = await loadRequest(payment.request_id);
    if (!request) return;
    const siteUrl = currentSiteOrigin();
    const plan = await loadPlan(payment.request_id, request.row.status, request.row.estimated_price_rub);
    if (request.recipient) {
      await deliver("payment_received", `payment-${payment.id}`, request.recipient,
        paymentReceivedEmail({ request: request.facts, amountRub: payment.amount_rub, kind: payment.kind, plan, siteUrl }));
    }
    if (payment.method === "yookassa") {
      await deliver("owner_payment", `owner-payment-${payment.id}`, ownerMailbox, ownerNoticeEmail({
        subject: `Получена оплата: ${formatRub(payment.amount_rub)}`,
        kicker: "Онлайн-оплата",
        title: "Получена оплата",
        intro: `${request.facts.name} оплатил(а) ${formatRub(payment.amount_rub)} через ЮKassa.`,
        rows: [
          ["Мастер-класс", request.facts.title],
          ["Оплачено всего", `${formatRub(plan.paidRub)} из ${formatRub(plan.totalRub)}`],
          ["Осталось", plan.remainingRub ? formatRub(plan.remainingRub) : "Оплачено полностью"],
          ["Контакт", request.row.contact],
        ],
        siteUrl,
      }));
    }
  } catch (error) {
    console.error(`[request emails] payment failed: ${error instanceof Error ? error.message : "unknown error"}`);
  }
}
