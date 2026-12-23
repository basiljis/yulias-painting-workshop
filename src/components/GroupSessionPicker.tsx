import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { estimateWorkshopPrice, formatWorkshopPrice } from "@/lib/workshop-pricing";
import { groupGoal } from "@/lib/workshop-schema";
import { Check, ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { getGroupSessions, type GroupSession } from "@/lib/workshop-dates.functions";
import { Calendar } from "@/components/ui/calendar";
import { groupDateStatus, sessionsOnDate } from "@/lib/group-calendar";
import { formatGroupDate, formatGroupDates } from "@/lib/group-dates";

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
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const activeDate = viewDate || selected?.date || "";
  const visibleSessions = sessionsOnDate(sessions.data ?? [], activeDate);
  return <>
    <fieldset className="form-section">
      <legend>Дата и тема группы</legend>
      {sessions.isPending ? <p role="status">Загружаем даты групп…</p> : null}
      {sessions.isError ? <p role="alert">Не удалось загрузить даты. <button type="button" onClick={() => void sessions.refetch()}>Повторить</button></p> : null}
      {sessions.data?.length === 0 ? <p role="status">Новые группы пока не объявлены. Загляните позже или выберите другой сценарий.</p> : null}
      <div className="group-calendar-layout">
        <div className="group-calendar-panel">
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
        </div>
        <div className="group-session-grid" aria-live="polite">
          {!activeDate && sessions.data?.length ? <p>Выберите отмеченную дату в календаре. Ближайшее занятие — {formatGroupDate(sessions.data[0]!.date)}.</p> : null}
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
                {session.seatsLeft === 0 ? "Мест нет" : `Свободно мест: ${session.seatsLeft} из ${session.capacity}`}
              </span>
            </div>
              <button type="button" className="primary-action group-session-select" disabled={session.seatsLeft === 0}
                aria-pressed={value === session.id} onClick={() => onSelect(session)}>
                {session.seatsLeft === 0 ? "Все места заняты" : value === session.id ? "Занятие выбрано" : "Выбрать занятие"}
              </button>
          </article>
        ))}
        </div>
      </div>
    </fieldset>
    {selected ? <label className="field-group form-section" data-field="seats">
      <span>Сколько мест вам нужно?</span>
      <input type="number" min={1} max={selected.seatsLeft} value={seats}
        onChange={(event) => onSeats(Number(event.target.value))} />
      <small>В этой группе свободно мест: {selected.seatsLeft}.</small>
    </label> : null}
    {selected && Number.isInteger(seats) && seats >= 1 && seats <= 5 ?
      <p className="group-booking-price" role="status">От {formatWorkshopPrice(estimateWorkshopPrice(groupGoal, seats, selected.price))} · {seats} чел.</p> : null}
  </>;
}
