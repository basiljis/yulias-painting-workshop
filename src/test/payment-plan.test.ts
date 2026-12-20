import { describe, expect, it } from "vitest";

import { paymentPlan, prepaymentAmount } from "@/lib/payment-plan";

const base = { totalRub: 70000, paidRub: 0, prepaymentPercent: 50 };

describe("Оплата заявки", () => {
  it("предоплата — заданная доля стоимости", () => {
    expect(prepaymentAmount(70000, 50)).toBe(35000);
    expect(prepaymentAmount(35000, 30)).toBe(10500);
  });
  it("«сразу при записи»: новую заявку можно оплатить немедленно", () => {
    const plan = paymentPlan({ ...base, status: "new", timing: "on_booking" });
    expect(plan.due).toEqual({ kind: "prepayment", amountRub: 35000 });
    expect(plan.waitingFor).toBeNull();
  });
  it("«после подтверждения»: новая заявка ждёт подтверждения, подтверждённую можно оплатить", () => {
    expect(paymentPlan({ ...base, status: "new", timing: "after_confirmation" }).waitingFor).toBe("confirmation");
    expect(paymentPlan({ ...base, status: "confirmed", timing: "after_confirmation" }).waitingFor).toBeNull();
  });
  it("после предоплаты нужно оплатить остаток, и видно, сколько уже внесено", () => {
    const plan = paymentPlan({ ...base, paidRub: 35000, status: "confirmed", timing: "on_booking" });
    expect(plan.state).toBe("prepaid");
    expect(plan.paidRub).toBe(35000);
    expect(plan.due).toEqual({ kind: "balance", amountRub: 35000 });
    expect(plan.waitingFor).toBeNull();
  });
  it("остаток нельзя оплатить, пока запись не подтверждена", () => {
    expect(paymentPlan({ ...base, paidRub: 35000, status: "new", timing: "on_booking" }).waitingFor).toBe("confirmation");
  });
  it("частично внесённая предоплата: остаётся доплатить разницу", () => {
    expect(paymentPlan({ ...base, paidRub: 10000, status: "confirmed", timing: "on_booking" }).due).toEqual({ kind: "prepayment", amountRub: 25000 });
  });
  it("полностью оплаченная заявка ничего не требует", () => {
    const plan = paymentPlan({ ...base, paidRub: 70000, status: "confirmed", timing: "on_booking" });
    expect(plan.state).toBe("paid");
    expect(plan.due).toBeNull();
    expect(plan.remainingRub).toBe(0);
  });
  it("отменённую заявку оплатить нельзя", () => {
    expect(paymentPlan({ ...base, status: "cancelled", timing: "on_booking" }).due).toBeNull();
  });
  it("предоплата 100% не оставляет остатка", () => {
    expect(paymentPlan({ ...base, prepaymentPercent: 100, status: "confirmed", timing: "on_booking" }).due)
      .toEqual({ kind: "prepayment", amountRub: 70000 });
  });
});
