import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { estimateWorkshopPrice, formatWorkshopPrice } from "@/lib/workshop-pricing";
import { groupGoal } from "@/lib/workshop-schema";
import { Check, ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { getGroupSessions, type GroupSession } from "@/lib/workshop-dates.functions";
import { Calendar } from "@/components/ui/calendar";
import { groupDateStatus, visibleGroupSessions } from "@/lib/group-calendar";
import { formatGroupDate, formatGroupDates, groupAvailabilityLabel, groupSizeLabel } from "@/lib/group-dates";

export { formatGroupDate } from "@/lib/group-dates";

export function GroupSessionPicker({ value, seats, onSelect, onSeats, initialSessions }: {
  initialSessions?: GroupSession[] | null;
  value: string;
  seats: number;
  onSelect: (session: GroupSession) => void;
  onSeats: (seats: number) => void;
}) {
  const getSessions = useServerFn(getGroupSessions);
  const sessions = useQuery({ queryKey: ["group-sessions"], queryFn: () => getSessions(), staleTime: 0,
    ...(initialSessions ? { initialData: initialSessions } : {}) });
  const selected = sessions.data?.find((session) => session.id === value);
  const [viewDate, setViewDate] = useState("");
  const [showCalendar, setShowCalendar] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const activeDate = showCalendar ? viewDate : "";
  const visibleSessions = visibleGroupSessions(sessions.data ?? [], activeDate);
  return <>
    <fieldset className="form-section">
      <legend>Дата и тема группы</legend>
      {sessions.isPending ? <p role="status">Загружаем даты групп…</p> : null}
      {sessions.isError ? <p role="alert">Не удалось загрузить даты. <button type="button" onClick={() => void sessions.refetch()}>Повторить</button></p> : null}
      {sessions.data?.length === 0 ? <p role="status">Новые группы пока не объявлены. Загляните позже или выберите другой сценарий.</p> : null}
      <div className="group-list-toolbar">
        <p>Посмотрите ближайшие занятия и выберите картину, которую хотите написать.</p>
        <Link to="/groups" className="secondary-action">Все группы с картинами →</Link>
        <button type="button" className="outline-action" aria-expanded={showCalendar}
          onClick={() => { setShowCalendar((current) => !current); setViewDate(""); }}>
          {showCalendar ? "Показать списком" : "Выбрать по календарю"}
        </button>
        {activeDate ? <button type="button" className="secondary-action" onClick={() => setViewDate("")}>Все занятия</button> : null}
      </div>
      <div className={`group-calendar-layout${showCalendar ? "" : " group-list-layout"}`}>
        {showCalendar ? <div className="group-calendar-panel">
          <Calendar mode="single" locale={ru} weekStartsOn={1}
            selected={activeDate ? new Date(`${activeDate}T12:00:00`) : undefined}
            disabled={(date) => groupDateStatus(sessions.data ?? [], format(date, "yyyy-MM-dd")) === "empty"}
            modifiers={{ available: (date) => groupDateStatus(sessions.data ?? [], format(date, "yyyy-MM-dd")) === "available",
              full: (date) => groupDateStatus(sessions.data ?? [], format(date, "yyyy-MM-dd")) === "full" }}
            modifiersClassNames={{ available: "group-day-available", full: "group-day-full" }}
            labels={{ labelDayButton: (date) => {
              const status = groupDateStatus(sessions.data ?? [], format(date, "yyyy-MM-dd"));
              return `${format(date, "d MMMM yyyy", { locale: ru })}${status === "full" ? ", мест нет" : status === "available" ? ", есть мастер-классы" : ""}`;
            }, labelNext: () => "Следующий месяц", labelPrevious: () => "Предыдущий месяц" }}
            onSelect={(date) => { if (date) setViewDate(format(date, "yyyy-MM-dd")); }} />
          <div className="group-calendar-legend"><span>● Есть места</span><span>○ Мест нет</span></div>
          <p className="upload-hint">Нажмите на отмеченную дату, чтобы увидеть тему и картину. Занятые занятия тоже можно посмотреть.</p>
        </div> : null}
        <div className="group-session-grid" aria-live="polite">
        {visibleSessions.map((session) => (
          <article key={session.id} className="group-session-card"
            data-selected={value === session.id} aria-label={session.theme}>
            <span className="group-session-image">
              {session.image ? <img src={session.image} alt={`Пример картины для темы «${session.theme}»`} loading="lazy" /> : null}
              <span className="artwork-check"><Check aria-hidden="true" /></span>
            </span>
            <div className="group-session-body">
              <span className="group-session-date">{formatGroupDates(session.date, session.secondDate)}</span>
              <strong>{session.theme}</strong>
              {session.description ? <Collapsible className="group-session-description"
                open={expandedId === session.id}
                onOpenChange={(open) => setExpandedId(open ? session.id : null)}>
                {expandedId !== session.id ? <span className="group-session-text group-session-excerpt">{session.description}</span> : null}
                <CollapsibleContent className="group-session-text group-session-full">{session.description}</CollapsibleContent>
                <CollapsibleTrigger className="group-description-toggle">
                  {expandedId === session.id ? "Свернуть описание" : "Подробнее о занятии"}
                  <ChevronDown aria-hidden="true" />
                </CollapsibleTrigger>
              </Collapsible> : null}
              <span className="group-session-seats">{formatWorkshopPrice(session.price)} за участника</span>
              <span className="group-session-seats">
                {groupAvailabilityLabel(session)}
              </span>
            </div>
            <div className="group-card-actions">
              <Link to="/groups/$sessionId" params={{ sessionId: session.id }} className="outline-action"
                aria-label={`Подробнее: ${session.theme}`}>Подробнее</Link>
              <button type="button" className="primary-action" disabled={!session.bookingOpen || session.seatsLeft === 0}
                aria-pressed={value === session.id} onClick={() => onSelect(session)}>
                {!session.bookingOpen ? "Занятие уже началось" : session.seatsLeft === 0 ? "Все места заняты" : value === session.id ? "Занятие выбрано" : "Выбрать занятие"}
              </button>
            </div>
          </article>
        ))}
        </div>
      </div>
    </fieldset>
    {selected ? <label className="field-group form-section" data-field="seats">
      <span>Сколько мест вам нужно?</span>
      <input type="number" min={1} max={selected.capacity} value={seats}
        onChange={(event) => onSeats(Number(event.target.value))} />
      <small>{groupSizeLabel(selected.capacity)}. Если нужного числа мест уже нет, мы сообщим об этом при отправке заявки.</small>
    </label> : null}
    {selected && Number.isInteger(seats) && seats >= 1 && seats <= selected.capacity ?
      <p className="group-booking-price" role="status">От {formatWorkshopPrice(estimateWorkshopPrice(groupGoal, seats, selected.price))} · {seats} чел.</p> : null}
  </>;
}
