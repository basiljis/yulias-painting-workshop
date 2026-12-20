export const prepaymentTimings = ["on_booking", "after_confirmation"] as const;
export type PrepaymentTiming = (typeof prepaymentTimings)[number];

export type PaymentPlanInput = {
  status: string;
  totalRub: number | null;
  paidRub: number;
  timing: string;
  prepaymentPercent: number;
};

export type PaymentPlan = {
  totalRub: number;
  paidRub: number;
  remainingRub: number;
  prepaymentRub: number;
  /** Что сейчас нужно оплатить; null — платить нечего. */
  due: { kind: "prepayment" | "balance"; amountRub: number } | null;
  /** Почему оплата сейчас недоступна, хотя сумма к оплате есть. */
  waitingFor: "confirmation" | null;
  state: "unpaid" | "prepaid" | "paid" | "cancelled" | "no_price";
};

/** Размер предоплаты: доля от стоимости, округлённая до рубля. */
export function prepaymentAmount(totalRub: number, percent: number) {
  const share = Math.min(100, Math.max(1, Math.round(percent)));
  return Math.round((totalRub * share) / 100);
}

/**
 * Что участник должен оплатить сейчас: сначала предоплату (сразу при записи или после подтверждения —
 * по настройке администратора), затем остаток, когда запись подтверждена.
 */
export function paymentPlan(input: PaymentPlanInput): PaymentPlan {
  const totalRub = input.totalRub ?? 0;
  const paidRub = Math.max(0, input.paidRub);
  const prepaymentRub = totalRub > 0 ? prepaymentAmount(totalRub, input.prepaymentPercent) : 0;
  const remainingRub = Math.max(0, totalRub - paidRub);
  const base = { totalRub, paidRub, remainingRub, prepaymentRub, due: null, waitingFor: null };
  if (totalRub <= 0) return { ...base, state: "no_price" };
  if (input.status === "cancelled") return { ...base, state: "cancelled" };
  if (remainingRub === 0) return { ...base, state: "paid" };
  const confirmed = input.status === "confirmed" || input.status === "done";
  if (paidRub < prepaymentRub) {
    const mayPay = confirmed || input.timing === "on_booking";
    return { ...base, state: "unpaid", due: { kind: "prepayment", amountRub: prepaymentRub - paidRub }, waitingFor: mayPay ? null : "confirmation" };
  }
  return { ...base, state: "prepaid", due: { kind: "balance", amountRub: remainingRub }, waitingFor: confirmed ? null : "confirmation" };
}

const stateLabels: Record<PaymentPlan["state"], string> = {
  unpaid: "Не оплачено",
  prepaid: "Предоплата внесена",
  paid: "Оплачено полностью",
  cancelled: "Запись отменена",
  no_price: "Стоимость не указана",
};

export function paymentStateLabel(state: PaymentPlan["state"]) {
  return stateLabels[state];
}

export function paymentKindLabel(kind: string) {
  return kind === "prepayment" ? "Предоплата" : "Остаток";
}
