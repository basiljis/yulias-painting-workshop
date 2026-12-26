import { paymentPlan, type PaymentPlan } from "@/lib/payment-plan";
import { groupGoal } from "@/lib/workshop-schema";

export type RequestFilters = { search: string; status: string; goal: string; payment: string };

export const emptyRequestFilters: RequestFilters = { search: "", status: "", goal: "", payment: "" };

/** Состояния оплаты, по которым можно отобрать заявки. */
export const paymentFilterStates = ["unpaid", "prepaid", "paid"] as const;

/** К какому виду относится заявка — по нему выбирается иконка в списке. */
export function requestKind(goal: string): "group" | "gift" | "interior" | "personal" {
  if (goal === groupGoal) return "group";
  const text = goal.toLowerCase();
  if (text.includes("подар") || text.includes("сертификат")) return "gift";
  if (text.includes("интерьер")) return "interior";
  return "personal";
}

type PayableRequest = { status: string; estimated_price_rub: number | null; workshop_payments: { amount_rub: number; status: string }[] };

/** Оплата заявки по тем же правилам, что и на странице оплаты: считаются только прошедшие платежи. */
export function requestPaymentPlan(request: PayableRequest, settings: { prepayment_timing: string; prepayment_percent: number } | null | undefined): PaymentPlan {
  return paymentPlan({
    status: request.status,
    totalRub: request.estimated_price_rub,
    paidRub: request.workshop_payments.filter((payment) => payment.status === "succeeded").reduce((sum, payment) => sum + payment.amount_rub, 0),
    timing: settings?.prepayment_timing ?? "after_confirmation",
    prepaymentPercent: settings?.prepayment_percent ?? 50,
  });
}

/** Подходит ли заявка под выбранные фильтры; пустой фильтр не ограничивает. */
export function matchesRequestFilters(
  request: { name: string; contact: string; goal: string; status: string; comment: string },
  paymentState: PaymentPlan["state"],
  filters: RequestFilters,
) {
  if (filters.status && request.status !== filters.status) return false;
  if (filters.goal && request.goal !== filters.goal) return false;
  if (filters.payment && paymentState !== filters.payment) return false;
  const query = filters.search.trim().toLowerCase();
  if (!query) return true;
  return [request.name, request.contact, request.goal, request.comment].some((value) => value.toLowerCase().includes(query));
}
