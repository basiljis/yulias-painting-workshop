import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import { formatGroupDate } from "@/lib/group-dates";
import { summarizePayments } from "@/lib/payment-stats";
import { formatWorkshopPrice } from "@/lib/workshop-pricing";

const periods = [{ days: 7, label: "7 дней" }, { days: 30, label: "30 дней" }, { days: 90, label: "90 дней" }, { days: 365, label: "Год" }];

function Share({ label, value, total }: { label: string; value: number; total: number }) {
  return (
    <li className="grid gap-1 text-sm">
      <span className="grid grid-cols-[minmax(0,1fr)_auto] gap-4">
        <span className="min-w-0 truncate">{label}</span>
        <span className="text-muted-foreground">{formatWorkshopPrice(value)}</span>
      </span>
      <span className="h-1 bg-muted" aria-hidden="true">
        <span className="block h-full bg-primary" style={{ width: `${total ? (value / total) * 100 : 0}%` }} />
      </span>
    </li>
  );
}

export function AdminIncome() {
  const [days, setDays] = useState(30);
  const income = useQuery({
    queryKey: ["admin-income", days],
    queryFn: async () => {
      const since = new Date(Date.now() - days * 86_400_000).toISOString();
      const { data, error } = await supabase.from("workshop_payments")
        .select("amount_rub, kind, method, paid_at, workshop_requests(goal, group_sessions(theme))")
        .eq("status", "succeeded").gte("paid_at", since).order("paid_at").limit(1000);
      if (error) throw error;
      return summarizePayments(data.flatMap((row) => (row.paid_at ? [{
        amountRub: row.amount_rub, kind: row.kind, method: row.method, paidAt: row.paid_at,
        workshop: row.workshop_requests?.group_sessions?.theme ?? row.workshop_requests?.goal ?? "Без названия",
      }] : [])));
    },
  });
  const data = income.data;
  const maxDay = Math.max(1, ...(data?.days.map((day) => day.incomeRub) ?? []));

  return (
    <section aria-labelledby="admin-income-title">
      <h2 id="admin-income-title" className="font-display text-3xl">Оплаты и доходы</h2>
      <p className="account-section-description">
        Только полученные деньги: оплаты картой через ЮKassa и оплаты, отмеченные в заявках вручную. Неоплаченные и отменённые счета не учитываются.
      </p>
      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Период">
        {periods.map((period) => (
          <button key={period.days} type="button" className="stats-period" aria-pressed={days === period.days}
            onClick={() => setDays(period.days)}>{period.label}</button>
        ))}
      </div>
      {income.isPending ? <p role="status" className="mt-6 text-sm">Загружаем оплаты…</p> : null}
      {income.isError ? <p role="alert" className="mt-6 text-sm text-destructive">Не удалось загрузить оплаты.</p> : null}
      {data ? (
        <>
          <dl className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="border border-border bg-card p-6">
              <dt className="text-xs uppercase tracking-wider text-muted-foreground">Доход</dt>
              <dd className="mt-2 font-display text-4xl" data-testid="income-total">{formatWorkshopPrice(data.incomeRub)}</dd>
            </div>
            <div className="border border-border bg-card p-6">
              <dt className="text-xs uppercase tracking-wider text-muted-foreground">Оплат</dt>
              <dd className="mt-2 font-display text-4xl" data-testid="income-count">{data.count}</dd>
            </div>
            <div className="border border-border bg-card p-6">
              <dt className="text-xs uppercase tracking-wider text-muted-foreground">Средняя оплата</dt>
              <dd className="mt-2 font-display text-4xl">{formatWorkshopPrice(data.averageRub)}</dd>
            </div>
          </dl>
          <div className="mt-4 border border-border bg-card p-6">
            <h3 className="font-display text-2xl">Доход по дням</h3>
            {data.days.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">За этот период оплат пока нет.</p> : (
              <ul className="stats-days" aria-label="Доход по дням">
                {data.days.map((day) => (
                  <li key={day.day} title={`${formatGroupDate(day.day)}: ${formatWorkshopPrice(day.incomeRub)}, оплат: ${day.count}`}>
                    <span className="sr-only">{formatGroupDate(day.day)}: {formatWorkshopPrice(day.incomeRub)}, оплат: {day.count}</span>
                    <i aria-hidden="true" style={{ height: `${Math.max(4, (day.incomeRub / maxDay) * 100)}%` }} />
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            <div className="border border-border bg-card p-6">
              <h3 className="font-display text-2xl">Способ оплаты</h3>
              <ul className="mt-4 grid gap-3">
                <Share label="Картой через ЮKassa" value={data.onlineRub} total={data.incomeRub} />
                <Share label="Отмечено вручную" value={data.manualRub} total={data.incomeRub} />
              </ul>
            </div>
            <div className="border border-border bg-card p-6">
              <h3 className="font-display text-2xl">Этап оплаты</h3>
              <ul className="mt-4 grid gap-3">
                <Share label="Предоплаты" value={data.prepaymentRub} total={data.incomeRub} />
                <Share label="Доплаты" value={data.balanceRub} total={data.incomeRub} />
              </ul>
            </div>
            <div className="border border-border bg-card p-6" data-testid="income-workshops">
              <h3 className="font-display text-2xl">Мастер-классы</h3>
              {data.workshops.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">Пока нет данных.</p> : null}
              <ul className="mt-4 grid gap-3">
                {data.workshops.map((row) => <Share key={row.name} label={`${row.name} · ${row.count}`} value={row.incomeRub} total={data.incomeRub} />)}
              </ul>
            </div>
          </div>
        </>
      ) : null}
    </section>
  );
}
