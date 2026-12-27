import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { CalendarDays, Minus, Plus, ArrowUpRight } from "lucide-react";

import { Calendar } from "@/components/ui/calendar";
import type { GroupSession } from "@/lib/workshop-dates.functions";
import { visibleGroupSessions } from "@/lib/group-calendar";
import { formatGroupDates, groupAvailabilityLabel, groupSizeLabel } from "@/lib/group-dates";
import { formatWorkshopPrice } from "@/lib/workshop-pricing";

/** Афиша групп: последовательные строки и календарь, без количества непроданных мест. */
export function GroupAgenda({ sessions, slug, date = "", onDate }: {
  sessions: GroupSession[]; slug?: string | undefined; date?: string; onDate: (date: string) => void;
}) {
  const shown = visibleGroupSessions(sessions, date);
  const dates = sessions.flatMap((session) => [session.date, session.secondDate].filter((value): value is string => Boolean(value)));
  const selected = dates.includes(date) ? new Date(`${date}T12:00:00`) : undefined;
  const [month, setMonth] = useState(() => new Date(`${dates.sort()[0] ?? new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Moscow" }).format(new Date())}T12:00:00`));
  return <div className="agenda-layout">
    <aside className="agenda-calendar" aria-label="Календарь мастер-классов">
      <p className="section-kicker"><CalendarDays aria-hidden="true" />Актуальные даты</p>
      <Calendar mode="single" locale={ru} weekStartsOn={1} month={month} onMonthChange={setMonth}
        selected={selected} disabled={(day) => !dates.includes(format(day, "yyyy-MM-dd"))}
        modifiers={{ scheduled: (day) => dates.includes(format(day, "yyyy-MM-dd")) }} modifiersClassNames={{ scheduled: "agenda-day" }}
        labels={{ labelDayButton: (day) => `${format(day, "d MMMM yyyy", { locale: ru })}${dates.includes(format(day, "yyyy-MM-dd")) ? ", мастер-класс" : ""}`,
          labelNext: () => "Следующий месяц", labelPrevious: () => "Предыдущий месяц" }}
        onSelect={(day) => onDate(day ? format(day, "yyyy-MM-dd") : "")} />
      <p className="agenda-calendar-hint">Отмечены дни опубликованных занятий. Нажмите дату, чтобы увидеть тему.</p>
      {date ? <button type="button" className="text-link" onClick={() => onDate("")}>Показать все даты</button> : null}
    </aside>
    <section className="agenda-list" aria-label="Все групповые занятия">
      {shown.map((session) => <AgendaRow key={session.id} session={session} slug={slug} />)}
      {shown.length === 0 ? <div className="agenda-empty"><h3>Скоро новые темы и даты</h3><p>Ближайшие занятия пока не объявлены. Можно выбрать индивидуальный мастер-класс.</p><Link to="/" hash="possibilities" className="secondary-action">Другие форматы →</Link></div> : null}
    </section>
  </div>;
}

function AgendaRow({ session, slug }: { session: GroupSession; slug?: string | undefined }) {
  const [count, setCount] = useState(1);
  const open = session.bookingOpen && session.seatsLeft > 0;
  return <article className="agenda-row" aria-label={session.theme}>
    <Link to="/groups/$sessionId" params={{ sessionId: session.id }} className="agenda-artwork" aria-label={`Посмотреть картину: ${session.theme}`}>
      {session.image ? <img src={session.image} alt={`Пример картины: ${session.theme}`} width={480} height={480} loading="lazy" />
        : <span>Пример картины<br />на странице занятия</span>}
    </Link>
    <div className="agenda-copy">
      <p className="section-kicker">Групповая живопись</p>
      <h2><Link to="/groups/$sessionId" params={{ sessionId: session.id }}>{session.theme}</Link></h2>
      <p className="agenda-date">{formatGroupDates(session.date, session.secondDate)}</p>
      {session.description ? <p className="agenda-description">{session.description}</p> : null}
      <p className="agenda-facts">{groupSizeLabel(session.capacity)} · материалы включены</p>
    </div>
    <div className="agenda-booking">
      <p className="agenda-price"><strong>{formatWorkshopPrice(session.price)}</strong><span>/ за участника</span></p>
      {open && slug ? <>
        <div className="agenda-purchase">
          <div className="ticket-counter" role="group" aria-label={`Количество билетов: ${session.theme}`}>
            <button type="button" aria-label="Уменьшить количество" disabled={count <= 1} onClick={() => setCount((value) => value - 1)}><Minus aria-hidden="true" /></button>
            <output aria-label="Количество билетов">{count}</output>
            <button type="button" aria-label="Увеличить количество" disabled={count >= session.capacity} onClick={() => setCount((value) => value + 1)}><Plus aria-hidden="true" /></button>
          </div>
          <Link to="/workshops/$slug" params={{ slug }} search={{ group: session.id, seats: count }} hash="request" className="primary-action"
            data-track="cta_click" data-track-place="agenda" aria-label={`Купить билет: ${session.theme}`}>Купить билет</Link>
        </div>
        {count > 1 ? <p className="agenda-total" role="status">Итого от {formatWorkshopPrice(session.price * count)} · {count} участника</p> : null}
      </> : <p className="agenda-availability">{groupAvailabilityLabel(session)}</p>}
      <Link to="/groups/$sessionId" params={{ sessionId: session.id }} className="outline-action agenda-details">Подробнее о событии<ArrowUpRight aria-hidden="true" /></Link>
      {open ? <small>Сначала запись, оплата — по условиям подтверждения.</small> : null}
    </div>
  </article>;
}
