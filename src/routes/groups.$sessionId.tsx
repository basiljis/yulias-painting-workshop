import { Link, createFileRoute, notFound } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { z } from "zod";
import { ArrowUpRight, CalendarDays, Users, Paintbrush } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { NotFoundPage, notFoundHead } from "@/components/NotFoundPage";
import { getGroupSession, getWorkshopTypes } from "@/lib/workshop-dates.functions";
import { formatGroupDates } from "@/lib/group-dates";
import { formatWorkshopPrice } from "@/lib/workshop-pricing";
import { groupGoal } from "@/lib/workshop-schema";
import { defaultWorkshopImage, pageHead } from "@/lib/seo";

const groupPageOptions = (id: string) => queryOptions({
  queryKey: ["group-page", id],
  queryFn: async () => {
    if (!z.uuid().safeParse(id).success) throw notFound();
    const [session, types] = await Promise.all([getGroupSession({ data: { id } }), getWorkshopTypes()]);
    const workshop = types.find((type) => type.goal === groupGoal);
    if (!session || !workshop) throw notFound();
    return { session, workshop };
  },
  staleTime: 0,
});

export const Route = createFileRoute("/groups/$sessionId")({
  staticData: { sitemap: true },
  loader: ({ context, params }) => context.queryClient.ensureQueryData(groupPageOptions(params.sessionId)),
  head: ({ loaderData }) => loaderData ? pageHead({
    title: `${loaderData.session.theme} — групповой мастер-класс | Юлия Просецкая`,
    description: `${loaderData.session.theme}. ${formatGroupDates(loaderData.session.date, loaderData.session.secondDate)}. ${formatWorkshopPrice(loaderData.session.price)} за участника. Материалы включены. Запись в группу.`,
    path: `/groups/${loaderData.session.id}`,
    image: { path: loaderData.session.image ? `/og/groups/${loaderData.session.id}` : defaultWorkshopImage, alt: loaderData.session.theme },
  }) : notFoundHead(),
  errorComponent: () => <main className="page-shell legal-page"><h1>Не удалось открыть занятие</h1><Link to="/">Вернуться на сайт</Link></main>,
  notFoundComponent: NotFoundPage,
  component: GroupPage,
});

function GroupPage() {
  const { sessionId } = Route.useParams();
  const { data: { session, workshop } } = useSuspenseQuery(groupPageOptions(sessionId));
  return <div id="top" className="bg-background text-foreground">
    <SiteHeader />
    <main className="page-shell group-detail-page">
      <Link to="/workshops/$slug" params={{ slug: workshop.slug }} hash="request" className="secondary-action">← Все групповые занятия</Link>
      <div className="group-detail-layout">
        <figure className="group-detail-artwork">
          {session.image ? <img src={session.image} alt={`Пример картины: ${session.theme}`} width={800} height={900} fetchPriority="high" /> : <div className="group-artwork-empty"><Paintbrush aria-hidden="true" /><span>Тема занятия — {session.theme}</span></div>}
          <figcaption>Пример картины, которую будем писать на занятии</figcaption>
        </figure>
        <div className="group-detail-copy">
          <p className="section-kicker">Живопись в небольшой группе</p>
          <h1>{session.theme}</h1>
          <p className="group-detail-date"><CalendarDays aria-hidden="true" />{formatGroupDates(session.date, session.secondDate)}</p>
          <div className="group-detail-facts">
            <span><Users aria-hidden="true" />До {session.capacity} участников</span>
            <span><Paintbrush aria-hidden="true" />Материалы включены</span>
          </div>
          <section aria-label="О занятии">
            <h2>Что будем рисовать</h2>
            {session.description ? <p className="group-detail-description">{session.description}</p> : <p>Вместе с Юлией напишем картину на тему «{session.theme}». Пример работы показан рядом.</p>}
          </section>
          <div className="group-detail-booking">
            <p className="group-detail-price">{formatWorkshopPrice(session.price)}<span>за одного участника</span></p>
            <p className="group-detail-availability">{session.seatsLeft ? `Свободно мест: ${session.seatsLeft} из ${session.capacity}` : "Все места заняты"}</p>
            {session.seatsLeft > 0 ? <Link to="/workshops/$slug" params={{ slug: workshop.slug }} search={{ group: session.id }} hash="request"
              className="primary-action" data-track="cta_click" data-track-place="group_page" data-track-service={groupGoal}>
              Записаться в эту группу<ArrowUpRight aria-hidden="true" />
            </Link> : <Link to="/workshops/$slug" params={{ slug: workshop.slug }} hash="request" className="outline-action">Выбрать другое занятие</Link>}
            <small>Статус заявки и оплату можно отслеживать в личном кабинете.</small>
          </div>
        </div>
      </div>
    </main>
    <SiteFooter />
  </div>;
}