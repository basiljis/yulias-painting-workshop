import { paymentPlan, type PaymentPlan } from "@/lib/payment-plan";
import { buildWorkshopReceipt } from "@/lib/yookassa-receipt";
import { createYookassaPayment, fetchYookassaPayment, yookassaAmount, type YookassaCredentials, type YookassaPayment } from "@/lib/yookassa.server";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function loadSettings() {
  const db = await admin();
  const { data } = await db.from("payment_settings")
    .select("yookassa_enabled, yookassa_shop_id, prepayment_timing, prepayment_percent").maybeSingle();
  const secretKey = process.env["YOOKASSA_SECRET_KEY"] ?? "";
  const credentials: YookassaCredentials | null =
    data?.yookassa_enabled && data.yookassa_shop_id && secretKey ? { shopId: data.yookassa_shop_id, secretKey } : null;
  // Ключ нужен и для сверки уже созданных платежей, даже если приём оплаты выключили.
  const verifyCredentials: YookassaCredentials | null =
    data?.yookassa_shop_id && secretKey ? { shopId: data.yookassa_shop_id, secretKey } : null;
  return {
    timing: data?.prepayment_timing ?? "after_confirmation",
    prepaymentPercent: data?.prepayment_percent ?? 50,
    credentials,
    verifyCredentials,
  };
}

/** Переносит в базу состояние платежа, полученное от самой ЮKassa (а не из тела уведомления). */
async function applyRemoteStatus(row: { id: string; amount_rub: number }, remote: YookassaPayment) {
  const db = await admin();
  if (remote.status === "succeeded" && remote.amount.value === yookassaAmount(row.amount_rub).value && remote.amount.currency === "RUB") {
    const { data: changed } = await db.from("workshop_payments").update({ status: "succeeded", paid_at: new Date().toISOString(), confirmation_url: null })
      .eq("id", row.id).eq("status", "pending").select("id");
    // Письмо уходит только когда платёж действительно перешёл в «оплачен» именно сейчас.
    if (changed?.length) {
      const { sendPaymentReceivedEmail } = await import("@/lib/request-emails.server");
      await sendPaymentReceivedEmail(row.id);
    }
  } else if (remote.status === "canceled") {
    await db.from("workshop_payments").update({ status: "canceled", confirmation_url: null }).eq("id", row.id).eq("status", "pending");
  }
}

/** Сверяет с ЮKassa один платёж по его номеру у провайдера; неизвестные номера игнорируются. */
export async function syncProviderPayment(providerPaymentId: string) {
  const db = await admin();
  const { data: row } = await db.from("workshop_payments").select("id, amount_rub, status")
    .eq("provider_payment_id", providerPaymentId).maybeSingle();
  if (!row || row.status !== "pending") return;
  const { verifyCredentials } = await loadSettings();
  if (!verifyCredentials) return;
  const remote = await fetchYookassaPayment(verifyCredentials, providerPaymentId);
  if (remote && remote.id === providerPaymentId) await applyRemoteStatus(row, remote);
}

export type PaymentSummary = {
  title: string;
  plan: PaymentPlan;
  onlineAvailable: boolean;
  payments: { id: string; amountRub: number; kind: string; method: string; paidAt: string | null }[];
};

async function loadState(requestId: string) {
  const db = await admin();
  const { data: request } = await db.from("workshop_requests")
    .select("id, name, contact, user_id, goal, status, estimated_price_rub, group_sessions(theme)").eq("id", requestId).maybeSingle();
  if (!request) return null;
  const settings = await loadSettings();
  const read = () => db.from("workshop_payments")
    .select("id, amount_rub, kind, method, status, provider_payment_id, confirmation_url, created_at, paid_at")
    .eq("request_id", requestId).order("created_at").limit(100);
  let { data: payments } = await read();
  const pending = (payments ?? []).filter((payment) => payment.status === "pending" && payment.provider_payment_id).slice(-5);
  if (pending.length && settings.verifyCredentials) {
    for (const payment of pending) {
      const remote = await fetchYookassaPayment(settings.verifyCredentials, payment.provider_payment_id ?? "");
      if (remote && remote.id === payment.provider_payment_id) await applyRemoteStatus(payment, remote);
    }
    ({ data: payments } = await read());
  }
  const rows = payments ?? [];
  const paidRub = rows.filter((payment) => payment.status === "succeeded").reduce((sum, payment) => sum + payment.amount_rub, 0);
  const plan = paymentPlan({
    status: request.status, totalRub: request.estimated_price_rub, paidRub,
    timing: settings.timing, prepaymentPercent: settings.prepaymentPercent,
  });
  return { request, settings, rows, plan };
}

/** Сводка по оплате заявки. Доступ — по номеру заявки; личных данных участника сводка не содержит. */
export async function loadPaymentSummary(requestId: string): Promise<PaymentSummary | null> {
  const state = await loadState(requestId);
  if (!state) return null;
  return {
    title: state.request.group_sessions?.theme ?? state.request.goal,
    plan: state.plan,
    onlineAvailable: state.settings.credentials !== null,
    payments: state.rows.filter((payment) => payment.status === "succeeded")
      .map((payment) => ({ id: payment.id, amountRub: payment.amount_rub, kind: payment.kind, method: payment.method, paidAt: payment.paid_at })),
  };
}

const REUSE_WINDOW_MS = 30 * 60 * 1000;

export async function startPayment(requestId: string, returnUrl: string) {
  const state = await loadState(requestId);
  if (!state) return { ok: false as const, message: "Заявка не найдена." };
  const { plan, settings, rows } = state;
  if (!plan.due) return { ok: false as const, message: "По этой заявке сейчас нечего оплачивать." };
  if (plan.waitingFor) return { ok: false as const, message: "Оплата станет доступна после того, как Юлия подтвердит запись." };
  if (!settings.credentials) return { ok: false as const, message: "Онлайн-оплата сейчас недоступна. Оплатить можно по счёту или по реквизитам." };
  const due = plan.due;
  const reusable = rows.find((payment) => payment.status === "pending" && payment.kind === due.kind && payment.amount_rub === due.amountRub
    && payment.confirmation_url && Date.now() - new Date(payment.created_at).getTime() < REUSE_WINDOW_MS);
  if (reusable?.confirmation_url) return { ok: true as const, url: reusable.confirmation_url };

  const db = await admin();
  let accountEmail: string | null = null;
  if (state.request.user_id) {
    const { data: account, error: accountError } = await db.auth.admin.getUserById(state.request.user_id);
    if (accountError) console.error("Payment receipt account lookup failed", accountError.message);
    accountEmail = account.user?.email ?? null;
  }
  const description = `${due.kind === "prepayment" ? "Предоплата" : "Доплата"} за мастер-класс «${state.request.group_sessions?.theme ?? state.request.goal}»`;
  let receipt: ReturnType<typeof buildWorkshopReceipt>;
  try {
    receipt = buildWorkshopReceipt({
      name: state.request.name,
      accountEmail,
      contact: state.request.contact,
      description,
      amountRub: due.amountRub,
      kind: due.kind,
    });
  } catch (error) {
    return { ok: false as const, message: error instanceof Error ? error.message : "Не удалось подготовить данные для чека." };
  }
  const { data: row, error } = await db.from("workshop_payments")
    .insert({ request_id: requestId, amount_rub: due.amountRub, kind: due.kind, method: "yookassa" }).select("id").single();
  if (error || !row) return { ok: false as const, message: "Не удалось начать оплату. Попробуйте ещё раз." };
  const remote = await createYookassaPayment(settings.credentials, {
    idempotenceKey: row.id,
    amountRub: due.amountRub,
    description,
    returnUrl,
    receipt,
  });
  const url = remote?.confirmation?.confirmation_url;
  if (!remote || !url) {
    await db.from("workshop_payments").update({ status: "canceled" }).eq("id", row.id);
    return { ok: false as const, message: "Платёжный сервис не ответил. Попробуйте позже или оплатите по реквизитам." };
  }
  await db.from("workshop_payments").update({ provider_payment_id: remote.id, confirmation_url: url }).eq("id", row.id);
  return { ok: true as const, url };
}
