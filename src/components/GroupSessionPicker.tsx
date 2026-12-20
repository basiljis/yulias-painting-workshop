import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { estimateWorkshopPrice, formatWorkshopPrice } from "@/lib/workshop-pricing";
import { groupGoal } from "@/lib/workshop-schema";
import { Check } from "lucide-react";
import { getGroupSessions, type GroupSession } from "@/lib/workshop-dates.functions";

export function formatGroupDate(date: string) {
  return format(new Date(`${date}T12:00:00`), "d MMMM yyyy, EEEE", { locale: ru });
}

export function GroupSessionPicker({ value, seats, onSelect, onSeats }: {
  value: string;
  seats: number;
  onSelect: (session: GroupSession) => void;
  onSeats: (seats: number) => void;
}) {
  const getSessions = useServerFn(getGroupSessions);
  const sessions = useQuery({ queryKey: ["group-sessions"], queryFn: () => getSessions(), staleTime: 0 });
  const selected = sessions.data?.find((session) => session.id === value);
  return <>
    <fieldset className="form-section">
      <legend>Дата и тема группы</legend>
      {sessions.isPending ? <p role="status">Загружаем даты групп…</p> : null}
      {sessions.isError ? <p role="alert">Не удалось загрузить даты. <button type="button" onClick={() => void sessions.refetch()}>Повторить</button></p> : null}
      {sessions.data?.length === 0 ? <p role="status">Новые группы пока не объявлены. Загляните позже или выберите другой сценарий.</p> : null}
      <div className="group-session-grid">
        {sessions.data?.map((session) => (
          <button key={session.id} type="button" className="group-session-card"
            data-selected={value === session.id} aria-pressed={value === session.id}
            disabled={session.seatsLeft === 0} onClick={() => onSelect(session)}>
            <span className="group-session-image">
              {session.image ? <img src={session.image} alt={`Пример картины для темы «${session.theme}»`} loading="lazy" /> : null}
              <span className="artwork-check"><Check aria-hidden="true" /></span>
            </span>
            <span className="group-session-body">
              <span className="group-session-date">{formatGroupDate(session.date)}</span>
              <strong>{session.theme}</strong>
              <span className="group-session-text">{session.description}</span>
              <span className="group-session-seats">{formatWorkshopPrice(session.price)} за участника</span>
              <span className="group-session-seats">
                {session.seatsLeft === 0 ? "Мест нет" : `Свободно мест: ${session.seatsLeft} из ${session.capacity}`}
              </span>
            </span>
          </button>
        ))}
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
