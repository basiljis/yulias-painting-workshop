import { GroupAgenda } from "@/components/GroupAgenda";
import { z } from "zod";
import { Link, createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { Paintbrush } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { NotFoundPage } from "@/components/NotFoundPage";
import { getGroupSessions, getWorkshopTypes } from "@/lib/workshop-dates.functions";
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
  validateSearch: z.object({ date: z.string().optional() }),
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogOptions),
  head: ({ loaderData }) => pageHead({
    title: "Групповые мастер-классы по живописи — темы и даты | Юлия Просецкая",
    description: "Выберите картину, которую хотите написать с Юлией Просецкой: ближайшие групповые мастер-классы, примеры работ, даты и стоимость.",
    path: "/groups",
    image: { path: loaderData?.sessions.find((session) => session.image) ? `/og/groups/${loaderData.sessions.find((session) => session.image)!.id}` : defaultWorkshopImage, alt: "Групповые мастер-классы Юлии Просецкой" },
  }),
  errorComponent: () => <main className="page-shell legal-page"><h1>Не удалось открыть расписание</h1><p>Попробуйте обновить страницу.</p><Link to="/">Вернуться на сайт</Link></main>,
  notFoundComponent: NotFoundPage,
  component: GroupCatalog,
});

function GroupCatalog() {
  const { date } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: { sessions, workshop } } = useSuspenseQuery(catalogOptions);
  return <div id="top" className="bg-background text-foreground">
    <SiteHeader />
    <main className="page-shell group-catalog-page">
      <Link to="/" hash="possibilities" className="secondary-action">← Все мастер-классы</Link>
      <header className="group-catalog-heading">
        <p className="section-kicker">Афиша мастерской</p>
        <h1>Ближайшие<br />мастер-классы.</h1>
        <p>Выберите тему по душе. В каждой карточке — пример будущей картины, даты и стоимость. Подробности и запись — на странице занятия.</p>
        <span><Paintbrush aria-hidden="true" />Материалы включены в стоимость</span>
      </header>
      <GroupAgenda sessions={sessions} slug={workshop?.slug} date={date ?? ""}
        onDate={(value) => void navigate({ to: ".", replace: true, resetScroll: false, search: value ? { date: value } : {} })} />
    </main>
    <SiteFooter />
  </div>;
}