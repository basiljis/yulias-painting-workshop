import { Link, createFileRoute, notFound, redirect, useLoaderData } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowUpRight } from "lucide-react";

import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { WorkshopForm } from "@/components/WorkshopForm";
import { pageHead, workshopImagePath, workshopJsonLd, workshopPath } from "@/lib/seo";
import { NotFoundPage, notFoundHead } from "@/components/NotFoundPage";
import { groupGoal } from "@/lib/workshop-schema";
import { getGroupSessions, getWorkshopTypes } from "@/lib/workshop-dates.functions";
import { resolveWorkshopAddress } from "@/lib/workshop-slug";
import { workshopCardPrice, formatWorkshopPrice } from "@/lib/workshop-pricing";
import { formatArtworkCaption, type ArtworkCaption } from "@/lib/workshop-types";
import fallbackImage from "@/assets/anniversary-bouquet.webp";
import { z } from "zod";

export const Route = createFileRoute("/workshops/$slug")({
  staticData: { sitemap: true },
  validateSearch: z.object({ group: z.uuid().optional().catch(undefined), seats: z.number().optional().catch(undefined) }),
  loaderDeps: ({ search }) => ({ group: search.group, seats: search.seats }),
  loader: async ({ params, deps }) => {
    const types = await getWorkshopTypes();
    const address = resolveWorkshopAddress(types, params.slug);
    // Прежние кириллические адреса переадресуются сервером навсегда, без JavaScript.
    if (address.kind === "redirect") throw redirect({ to: "/workshops/$slug", params: { slug: address.slug }, statusCode: 301 });
    const workshop = address.kind === "page" ? types.find((item) => item.slug === address.slug) : undefined;
    if (!workshop) throw notFound();
    // Расписание группы приходит вместе со страницей, чтобы даты были в исходном HTML.
    const sessions = workshop.goal === groupGoal ? await getGroupSessions().catch(() => null) : null;
    return { workshop, types, sessions, initialCount: deps.seats ?? 1, selectedSession: sessions?.find((session) => session.id === deps.group && session.bookingOpen && session.seatsLeft > 0) ?? null };
  },
  head: ({ loaderData }) => loaderData
    ? pageHead({
        title: loaderData.workshop.seoTitle,
        description: loaderData.workshop.metaDescription,
        path: workshopPath(loaderData.workshop.slug),
        jsonLd: workshopJsonLd(loaderData.workshop),
        image: { path: workshopImagePath(loaderData.workshop), alt: loaderData.workshop.h1 },
      })
    : notFoundHead(),
  errorComponent: () => <main className="page-shell legal-page"><h1>Не удалось открыть мастер-класс</h1><Link to="/">Вернуться на сайт</Link></main>,
  notFoundComponent: NotFoundPage,
  component: WorkshopPage,
});

function WorkshopPage() {
  const { workshop, types, sessions, selectedSession, initialCount } = Route.useLoaderData();
  const { pricePerPerson } = useLoaderData({ from: "__root__" });
  const [selection, setSelection] = useState<{ goal: string; version: number }>();
  return <div id="top" className="bg-background text-foreground">
    <SiteHeader />
    <main className="page-shell workshop-detail">
      <Link to="/" hash="possibilities" className="secondary-action">← Все мастер-классы</Link>
      <div className="workshop-detail-layout">
        <WorkshopArtwork
          key={workshop.goal}
          goal={workshop.goal}
          image={workshop.image ?? fallbackImage}
          caption={workshop.image || formatArtworkCaption(workshop.imageCaption) ? workshop.imageCaption : { title: "Юбилейный букет", author: "Юлия Просецкая", year: null }}
          secondImage={workshop.secondImage}
          secondCaption={workshop.secondImageCaption}
        />
        <div className="workshop-detail-copy">
          <p className="section-kicker">{workshop.note}</p>
          <h1>{workshop.h1}</h1>
          <p>{workshop.description}</p>
          <div className="card-pricing"><p>{workshopCardPrice(workshop.price)}</p><span>{workshop.capacityText}</span></div>
          {workshop.goal !== groupGoal ? <div className="workshop-variant-note">
            <p><strong>1 или 2 дня на выбор</strong> · один день около 6 часов, два дня примерно по 3,5 часа, с перерывами на кофе и еду. Для индивидуального занятия и встречи вдвоём выбирайте свободные даты, если Юлия открыла их в панели; иначе согласуем лично.</p>
            <p><strong>Меньшая картина — от {formatWorkshopPrice(workshop.price / 2)} за участника.</strong> Каждая сторона вдвое меньше, например 100 × 100 см → 50 × 50 см. Те же сюжеты и материалы, половина стоимости.</p>
          </div> : null}
          <h2>О мастер-классе</h2>
          <p>{workshop.details}</p>
          {workshop.steps.length ? <><h2>Как это проходит</h2><ol>{workshop.steps.map((step) => <li key={step}>{step}</li>)}</ol></> : null}
          <a href="#request" className="primary-action" data-track="cta_click" data-track-place="workshop_page" data-track-service={workshop.goal} onClick={() => setSelection((current) => ({ goal: workshop.goal, version: (current?.version ?? 0) + 1 }))}>
            Записаться на мастер-класс <ArrowUpRight aria-hidden="true" />
          </a>
        </div>
      </div>
      <section id="request" aria-label="Запись на мастер-класс">
        <h2>Записаться на мастер-класс</h2>
        <WorkshopForm key={`${workshop.goal}:${selectedSession?.id ?? ""}`} initialGoal={workshop.goal} initialCount={initialCount} initialGroupSession={selectedSession} groupSessions={sessions} selection={selection} basePrice={pricePerPerson} types={types} />
      </section>
    </main>
    <SiteFooter />
  </div>;
}

function WorkshopArtwork({ goal, image, caption, secondImage, secondCaption }: {
  goal: string; image: string; caption: ArtworkCaption; secondImage: string | null; secondCaption: ArtworkCaption;
}) {
  const [active, setActive] = useState(0);
  const items = secondImage ? [{ src: image, caption }, { src: secondImage, caption: secondCaption }] : [{ src: image, caption }];
  const current = items[active] ?? items[0]!;
  const formatted = formatArtworkCaption(current.caption);
  return <figure className="workshop-artwork" aria-label="Картины мастер-класса">
    <img src={current.src} alt={formatted ? [formatted.work, formatted.author].filter(Boolean).join(" — ") : `${goal} — фотография ${active + 1}`} width={800} height={800} fetchPriority="high" />
    {formatted ? <figcaption className="workshop-artwork-caption">
      {formatted.author ? <span>{formatted.author}</span> : null}
      {formatted.work ? <span>{formatted.work}</span> : null}
    </figcaption> : null}
    {secondImage ? <div className="workshop-artwork-switch" aria-label="Переключить фотографию">
      {items.map((item, index) => <button key={item.src} type="button" aria-label={`Фотография ${index + 1}`} aria-pressed={active === index} onClick={() => setActive(index)}>
        <img src={item.src} alt="" width={64} height={64} loading="lazy" />
        <span>{index + 1} / 2</span>
      </button>)}
    </div> : null}
  </figure>;
}