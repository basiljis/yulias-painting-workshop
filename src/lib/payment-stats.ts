/** Сводка по полученным оплатам для статистики администратора. Считаются только состоявшиеся платежи. */
export type PaidPayment = { amountRub: number; kind: string; method: string; paidAt: string; workshop: string };

export type PaymentSummary = {
  incomeRub: number;
  count: number;
  averageRub: number;
  onlineRub: number;
  manualRub: number;
  prepaymentRub: number;
  balanceRub: number;
  days: { day: string; incomeRub: number; count: number }[];
  workshops: { name: string; incomeRub: number; count: number }[];
};

const moscowDay = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Moscow" });

export function summarizePayments(payments: PaidPayment[]): PaymentSummary {
  const days = new Map<string, { incomeRub: number; count: number }>();
  const workshops = new Map<string, { incomeRub: number; count: number }>();
  const summary = { incomeRub: 0, count: 0, onlineRub: 0, manualRub: 0, prepaymentRub: 0, balanceRub: 0 };
  for (const payment of payments) {
    summary.incomeRub += payment.amountRub;
    summary.count += 1;
    if (payment.method === "manual") summary.manualRub += payment.amountRub;
    else summary.onlineRub += payment.amountRub;
    if (payment.kind === "prepayment") summary.prepaymentRub += payment.amountRub;
    else summary.balanceRub += payment.amountRub;
    for (const [bucket, key] of [[days, moscowDay.format(new Date(payment.paidAt))], [workshops, payment.workshop]] as const) {
      const entry = bucket.get(key) ?? { incomeRub: 0, count: 0 };
      entry.incomeRub += payment.amountRub;
      entry.count += 1;
      bucket.set(key, entry);
    }
  }
  return {
    ...summary,
    averageRub: summary.count ? Math.round(summary.incomeRub / summary.count) : 0,
    days: [...days].map(([day, value]) => ({ day, ...value })).sort((a, b) => a.day.localeCompare(b.day)),
    workshops: [...workshops].map(([name, value]) => ({ name, ...value })).sort((a, b) => b.incomeRub - a.incomeRub),
  };
}
