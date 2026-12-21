import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { getGroupSessions } from "@/lib/workshop-dates.functions";
import { groupGoal } from "@/lib/workshop-schema";
import { formatGroupDate } from "@/components/GroupSessionPicker";

export function UpcomingGroupSessions() {
  const getSessions = useServerFn(getGroupSessions);
  const sessions = useQuery({ queryKey: ["group-sessions"], queryFn: () => getSessions(), staleTime: 0 });
  return <div className="upcoming-group-sessions" aria-label="Ближайшие группы">
    <p className="section-kicker">Ближайшие даты и темы</p>
    {sessions.isPending ? <p role="status">Загружаем расписание…</p> : null}
    {sessions.isError ? <p role="alert">Не удалось загрузить расписание. <button type="button" onClick={() => void sessions.refetch()}>Повторить</button></p> : null}
    {sessions.data?.length === 0 ? <p>Новые группы пока не объявлены. Даты и темы появятся здесь после публикации расписания.</p> : null}
    {sessions.data?.slice(0, 3).map((session) => <Link key={session.id} to="/workshops/$goal" params={{ goal: groupGoal }} hash="request" className="upcoming-group-row">
      <span>{formatGroupDate(session.date)}</span><strong>{session.theme}</strong>
      <small>{session.seatsLeft ? `Свободно мест: ${session.seatsLeft} из ${session.capacity}` : "Все места заняты"}</small>
    </Link>)}
  </div>;
}