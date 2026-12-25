import { Link, createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { CalendarDays, ArrowUpRight, Paintbrush } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { NotFoundPage } from "@/components/NotFoundPage";
import { getGroupSessions, getWorkshopTypes } from "@/lib/workshop-dates.functions";
import { formatGroupDates } from "@/lib/group-dates";
import { formatWorkshopPrice } from "@/lib/workshop-pricing";
import { groupGoal } from "@/lib/workshop-schema";
import { defaultWorkshopImage, pageHead } from "@/lib/seo";

const catalogOptions = queryOptions({
  queryKey: ["group-catalog"],
  queryFn: async () => {
    const [sessions, types] = await Promise.all([getGroupSessions(), getWorkshopTypes()]);
    return { sessions, workshop: types.find((type) => type.goal === groupGoal) };
  },
  staleTime: 0,
});

export const Route = createFileRoute("/groups/")({
  staticData: { sitemap: true },
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogOptions),
  head: ({ loaderData }) => pageHead({
    title: "Групповые мастер-классы по живописи — темы и даты | Юлия Просецкая",
    description: "Выберите картину, которую хотите написать с Юлией Просецкой: ближайшие групповые мастер-классы, примеры работ, даты, стоимость и свободные места.",
    path: "/groups",
    image: { path: loaderData?.sessions.find((session) => session.image) ? `/og/groups/${loaderData.sessions.find((session) => session.image)!.id}` : defaultWorkshopImage, alt: "Групповые мастер-классы Юлии Просецкой" },
  }),
  errorComponent: () => <main className="page-shell legal-page"><h1>Не удалось открыть расписание</h1><p>Попробуйте обновить страницу.</p><Link to="/">Вернуться на сайт</Link></main>,
  notFoundComponent: NotFoundPage,
  component: GroupCatalog,
});

function GroupCatalog() {
  const { data: { sessions, workshop } } = useSuspenseQuery(catalogOptions);
  return <div id="top" className="bg-background text-foreground">
    <SiteHeader />
    <main className="page-shell group-catalog-page">
      <Link to="/" hash="possibilities" className="secondary-action">← Все мастер-классы</Link>
      <header className="group-catalog-heading">
        <p className="section-kicker">Темы и ближайшие даты</p>
        <h1>Картина, которую<br />напишем вместе.</h1>
        <p>Выберите тему по душе. В каждой карточке — пример будущей картины, даты и свободные места. Подробности и запись — на странице занятия.</p>
        <span><Paintbrush aria-hidden="true" />Материалы включены в стоимость</span>
      </header>
      <section aria-label="Все групповые занятия" className="group-catalog-grid">
        {sessions.map((session, index) => <article key={session.id} className="group-catalog-card" aria-label={session.theme}>
          <Link to="/groups/$sessionId" params={{ sessionId: session.id }} className="group-catalog-artwork" aria-label={`Посмотреть картину: ${session.theme}`}>
            {session.image ? <img src={session.image} alt={`Пример картины: ${session.theme}`} width={800} height={600}
              {...(index === 0 ? { fetchPriority: "high" as const } : { loading: "lazy" as const })} /> : <span className="group-artwork-empty"><Paintbrush aria-hidden="true" />{session.theme}</span>}
          </Link>
          <div className="group-catalog-body">
            <p className="group-catalog-date"><CalendarDays aria-hidden="true" />{formatGroupDates(session.date, session.secondDate)}</p>
            <h2>{session.theme}</h2>
            {session.description ? <p className="group-session-excerpt">{session.description}</p> : null}
            <div className="group-catalog-price"><strong>{formatWorkshopPrice(session.price)}</strong><span>за участника</span></div>
            <p className="group-detail-availability">{session.seatsLeft > 0 ? `Свободно мест: ${session.seatsLeft} из ${session.capacity}` : "Все места заняты"}</p>
          </div>
          <div className="group-card-actions">
            <Link to="/groups/$sessionId" params={{ sessionId: session.id }} className="outline-action" aria-label={`Подробнее: ${session.theme}`}>Подробнее<ArrowUpRight aria-hidden="true" /></Link>
            {workshop && session.seatsLeft > 0 ? <Link to="/workshops/$slug" params={{ slug: workshop.slug }} search={{ group: session.id }} hash="request" className="primary-action" aria-label={`Записаться: ${session.theme}`}>Записаться</Link> : null}
          </div>
        </article>)}
      </section>
      {sessions.length === 0 ? <div className="account-empty-state"><CalendarDays aria-hidden="true" /><h2>Скоро новые темы и даты</h2><p>Ближайшие групповые занятия пока не объявлены. Можно выбрать другой мастер-класс.</p><Link to="/" hash="possibilities" className="secondary-action">Посмотреть мастер-классы →</Link></div> : null}
    </main>
    <SiteFooter />
  </div>;
}