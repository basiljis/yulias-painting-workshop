import { describe, expect, it } from "vitest";

import { summarizePayments } from "@/lib/payment-stats";

describe("summarizePayments", () => {
  const payments = [
    { amountRub: 17500, kind: "prepayment", method: "yookassa", paidAt: "2026-12-20T10:00:00Z", workshop: "Картина в интерьер" },
    { amountRub: 17500, kind: "balance", method: "manual", paidAt: "2026-12-20T22:30:00Z", workshop: "Картина в интерьер" },
    { amountRub: 10000, kind: "prepayment", method: "yookassa", paidAt: "2026-12-22T09:00:00Z", workshop: "Зимний пейзаж" },
  ];

  it("adds up income and splits it by payment route and stage", () => {
    const summary = summarizePayments(payments);
    expect(summary).toMatchObject({
      incomeRub: 45000, count: 3, averageRub: 15000, onlineRub: 27500, manualRub: 17500, prepaymentRub: 27500, balanceRub: 17500,
    });
  });

  it("groups by Moscow day and by workshop", () => {
    const summary = summarizePayments(payments);
    // 22:30 UTC — уже следующий день по Москве.
    expect(summary.days).toEqual([
      { day: "2026-12-20", incomeRub: 17500, count: 1 },
      { day: "2026-12-21", incomeRub: 17500, count: 1 },
      { day: "2026-12-22", incomeRub: 10000, count: 1 },
    ]);
    expect(summary.workshops).toEqual([
      { name: "Картина в интерьер", incomeRub: 35000, count: 2 },
      { name: "Зимний пейзаж", incomeRub: 10000, count: 1 },
    ]);
  });

  it("returns zeros when nothing was paid", () => {
    expect(summarizePayments([])).toMatchObject({ incomeRub: 0, count: 0, averageRub: 0, days: [], workshops: [] });
  });
});
