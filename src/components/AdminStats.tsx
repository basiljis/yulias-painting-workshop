import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { formatGroupDate } from "@/components/GroupSessionPicker";
import { supabase } from "@/integrations/supabase/client";
import { siteStatsSchema } from "@/lib/page-view-schema";

const periods = [{ days: 7, label: "7 дней" }, { days: 30, label: "30 дней" }, { days: 90, label: "90 дней" }];
const deviceLabels: Record<string, string> = { desktop: "Компьютер", tablet: "Планшет", mobile: "Телефон" };
const pageLabels: Record<string, string> = {
  "/": "Главная", "/rules": "Правила посещения", "/payment": "Оплата и возврат", "/contacts": "Контакты и реквизиты",
  "/privacy": "Политика конфиденциальности", "/consent": "Согласие на обработку данных", "/terms": "Пользовательское соглашение",
  "/cookies": "Настройки cookies",
};

function StatList({ title, empty, rows, unit }: { title: string; empty: string; rows: { name: string; views: number }[]; unit: string }) {
  const max = Math.max(1, ...rows.map((row) => row.views));
  return (
    <div className="border border-border bg-card p-6" data-testid="stat-list">
      <h3 className="font-display text-2xl">{title}</h3>
      {rows.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">{empty}</p> : null}
      <ul className="mt-4 grid gap-3">
        {rows.map((row) => (
          <li key={row.name} className="grid gap-1 text-sm">
            <span className="grid grid-cols-[minmax(0,1fr)_auto] gap-4">
              <span className="min-w-0 truncate">{row.name}</span>
              <span className="text-muted-foreground">{row.views} {unit}</span>
            </span>
            <span className="h-1 bg-muted" aria-hidden="true">
              <span className="block h-full bg-primary" style={{ width: `${(row.views / max) * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AdminStats() {
  const [days, setDays] = useState(30);
  const stats = useQuery({
    queryKey: ["admin-site-stats", days],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_site_stats", { _days: days });
      if (error) throw error;
      return siteStatsSchema.parse(data);
    },
  });
  const data = stats.data;
  const maxDay = Math.max(1, ...(data?.days.map((day) => day.views) ?? []));

  return (
    <section aria-labelledby="admin-stats-title">
      <h2 id="admin-stats-title" className="font-display text-3xl">Посещения сайта</h2>
      <p className="account-section-description">
        Сайт считает просмотры открытых страниц сам, без cookies и без сведений о посетителях. Визит — одно открытие сайта во вкладке.
        Кабинеты, страница входа и предпросмотр в редакторе не учитываются.
      </p>
      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Период">
        {periods.map((period) => (
          <button key={period.days} type="button" className="stats-period" aria-pressed={days === period.days}
            onClick={() => setDays(period.days)}>{period.label}</button>
        ))}
      </div>
      {stats.isPending ? <p role="status" className="mt-6 text-sm">Загружаем статистику…</p> : null}
      {stats.isError ? <p role="alert" className="mt-6 text-sm text-destructive">Не удалось загрузить статистику.</p> : null}
      {data ? (
        <>
          <dl className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="border border-border bg-card p-6">
              <dt className="text-xs uppercase tracking-wider text-muted-foreground">Визиты</dt>
              <dd className="mt-2 font-display text-5xl" data-testid="stat-visits">{data.visits}</dd>
            </div>
            <div className="border border-border bg-card p-6">
              <dt className="text-xs uppercase tracking-wider text-muted-foreground">Просмотры страниц</dt>
              <dd className="mt-2 font-display text-5xl" data-testid="stat-views">{data.views}</dd>
            </div>
          </dl>
          <div className="mt-4 border border-border bg-card p-6">
            <h3 className="font-display text-2xl">По дням</h3>
            {data.days.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">За этот период посещений пока нет.</p> : (
              <ul className="stats-days" aria-label="Просмотры по дням">
                {data.days.map((day) => (
                  <li key={day.day} title={`${formatGroupDate(day.day)}: ${day.views} просмотров, ${day.visits} визитов`}>
                    <span className="sr-only">{formatGroupDate(day.day)}: {day.views} просмотров, {day.visits} визитов</span>
                    <i aria-hidden="true" style={{ height: `${Math.max(4, (day.views / maxDay) * 100)}%` }} />
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            <StatList title="Страницы" empty="Пока нет данных." unit="просм."
              rows={data.pages.map((row) => ({ ...row, name: pageLabels[row.name] ?? row.name }))} />
            <StatList title="Откуда пришли" empty="Переходов с других сайтов пока нет." unit="виз." rows={data.referrers} />
            <StatList title="Устройства" empty="Пока нет данных." unit="виз."
              rows={data.devices.map((row) => ({ ...row, name: deviceLabels[row.name] ?? row.name }))} />
          </div>
        </>
      ) : null}
    </section>
  );
}
