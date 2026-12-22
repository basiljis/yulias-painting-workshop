import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { getGroupSessions, type GroupSession } from "@/lib/workshop-dates.functions";
import { formatGroupDates } from "@/lib/group-dates";

export function UpcomingGroupSessions({ slug, initialSessions }: { slug: string; initialSessions: GroupSession[] | null }) {
  const getSessions = useServerFn(getGroupSessions);
  const sessions = useQuery({ queryKey: ["group-sessions"], queryFn: () => getSessions(), staleTime: 0,
    ...(initialSessions ? { initialData: initialSessions } : {}) });
  return <div className="upcoming-group-sessions" aria-label="Ближайшие группы">
    <p className="section-kicker">Ближайшие даты и темы</p>
    {sessions.data?.length ? null : <p>Ближайшие даты согласуем при записи.</p>}
    {sessions.data?.slice(0, 3).map((session) => <Link key={session.id} to="/workshops/$slug" params={{ slug }} hash="request" className="upcoming-group-row">
      <span className="upcoming-group-date">{formatGroupDates(session.date, session.secondDate)}</span><strong>{session.theme}</strong>
      <small>{session.seatsLeft ? `Свободно мест: ${session.seatsLeft} из ${session.capacity}` : "Все места заняты"}</small>
    </Link>)}
  </div>;
}