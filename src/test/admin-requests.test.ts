import { describe, expect, it } from "vitest";

import { emptyRequestFilters, matchesRequestFilters, requestKind, requestPaymentPlan } from "@/lib/admin-requests";

const request = { name: "Анна Котова", contact: "+7 900 000-00-00", goal: "Картина в интерьер", status: "confirmed", comment: "Хочу море" };

describe("заявки в панели администратора", () => {
  it("определяет вид заявки для иконки", () => {
    expect(requestKind("Записаться в группу")).toBe("group");
    expect(requestKind("Мастер-класс в подарок")).toBe("gift");
    expect(requestKind("Картина в интерьер")).toBe("interior");
    expect(requestKind("Попробовать живопись в мастерской")).toBe("personal");
  });

  it("считает оплату только по прошедшим платежам", () => {
    const base = { status: "confirmed", estimated_price_rub: 35000 };
    const settings = { prepayment_timing: "after_confirmation", prepayment_percent: 50 };
    expect(requestPaymentPlan({ ...base, workshop_payments: [{ amount_rub: 17500, status: "pending" }] }, settings).state).toBe("unpaid");
    expect(requestPaymentPlan({ ...base, workshop_payments: [{ amount_rub: 17500, status: "succeeded" }] }, settings).state).toBe("prepaid");
    expect(requestPaymentPlan({ ...base, workshop_payments: [{ amount_rub: 17500, status: "succeeded" }, { amount_rub: 17500, status: "succeeded" }] }, settings).state).toBe("paid");
  });

  it("отбирает по статусу, мастер-классу, оплате и тексту", () => {
    expect(matchesRequestFilters(request, "prepaid", emptyRequestFilters)).toBe(true);
    expect(matchesRequestFilters(request, "prepaid", { ...emptyRequestFilters, status: "new" })).toBe(false);
    expect(matchesRequestFilters(request, "prepaid", { ...emptyRequestFilters, status: "confirmed", goal: "Картина в интерьер", payment: "prepaid" })).toBe(true);
    expect(matchesRequestFilters(request, "prepaid", { ...emptyRequestFilters, payment: "paid" })).toBe(false);
    expect(matchesRequestFilters(request, "prepaid", { ...emptyRequestFilters, goal: "Записаться в группу" })).toBe(false);
    expect(matchesRequestFilters(request, "prepaid", { ...emptyRequestFilters, search: "  котова " })).toBe(true);
    expect(matchesRequestFilters(request, "prepaid", { ...emptyRequestFilters, search: "море" })).toBe(true);
    expect(matchesRequestFilters(request, "prepaid", { ...emptyRequestFilters, search: "горы" })).toBe(false);
  });
});
