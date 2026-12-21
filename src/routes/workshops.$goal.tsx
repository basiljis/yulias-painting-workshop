import { Link, createFileRoute, notFound, useLoaderData } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowUpRight } from "lucide-react";

import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { WorkshopForm } from "@/components/WorkshopForm";
import { legalHead } from "@/components/LegalPage";
import { getWorkshopTypes } from "@/lib/workshop-dates.functions";
import { workshopCardPrice } from "@/lib/workshop-pricing";
import fallbackImage from "@/assets/anniversary-bouquet.webp";

export const Route = createFileRoute("/workshops/$goal")({
  loader: async ({ params }) => {
    const types = await getWorkshopTypes();
    const workshop = types.find((item) => item.goal === params.goal);
    if (!workshop) throw notFound();
    return { workshop, types };
  },
  head: ({ loaderData }) => legalHead(loaderData?.workshop.goal ?? "Мастер-класс", loaderData?.workshop.description ?? "Мастер-классы с Юлией Просецкой."),
  errorComponent: () => <main className="page-shell legal-page"><h1>Не удалось открыть мастер-класс</h1><Link to="/">Вернуться на сайт</Link></main>,
  notFoundComponent: () => <main className="page-shell legal-page"><h1>Мастер-класс не найден</h1><Link to="/" hash="possibilities">Все мастер-классы</Link></main>,
  component: WorkshopPage,
});

function WorkshopPage() {
  const { workshop, types } = Route.useLoaderData();
  const { pricePerPerson } = useLoaderData({ from: "__root__" });
  const [selection, setSelection] = useState<{ goal: string; version: number }>();
  return <div id="top" className="bg-background text-foreground">
    <SiteHeader />
    <main className="page-shell workshop-detail">
      <Link to="/" hash="possibilities" className="secondary-action">← Все мастер-классы</Link>
      <div className="workshop-detail-layout">
        <WorkshopArtwork key={workshop.goal} goal={workshop.goal} image={workshop.image ?? fallbackImage} secondImage={workshop.secondImage} />
        <div className="workshop-detail-copy">
          <p className="section-kicker">{workshop.note}</p>
          <h1>{workshop.goal}</h1>
          <p>{workshop.description}</p>
          <div className="card-pricing"><p>{workshopCardPrice(workshop.price)}</p><span>{workshop.capacityText}</span></div>
          <h2>О мастер-классе</h2>
          <p>{workshop.details}</p>
          {workshop.steps.length ? <><h2>Как это проходит</h2><ol>{workshop.steps.map((step) => <li key={step}>{step}</li>)}</ol></> : null}
          <a href="#request" className="primary-action" onClick={() => setSelection((current) => ({ goal: workshop.goal, version: (current?.version ?? 0) + 1 }))}>
            Записаться на мастер-класс <ArrowUpRight aria-hidden="true" />
          </a>
        </div>
      </div>
      <section id="request" aria-label="Запись на мастер-класс">
        <h2>Записаться на мастер-класс</h2>
        <WorkshopForm key={workshop.goal} initialGoal={workshop.goal} selection={selection} basePrice={pricePerPerson} types={types} />
      </section>
    </main>
    <SiteFooter />
  </div>;
}

function WorkshopArtwork({ goal, image, secondImage }: { goal: string; image: string; secondImage: string | null }) {
  const [active, setActive] = useState(0);
  const images = secondImage ? [image, secondImage] : [image];
  return <figure className="workshop-artwork" aria-label="Картины мастер-класса">
    <img src={images[active] ?? image} alt={`${goal} — фотография ${active + 1}`} width={800} height={800} fetchPriority="high" />
    {secondImage ? <div className="workshop-artwork-switch" aria-label="Переключить фотографию">
      {images.map((src, index) => <button key={src} type="button" aria-label={`Фотография ${index + 1}`} aria-pressed={active === index} onClick={() => setActive(index)}>
        <img src={src} alt="" width={64} height={64} loading="lazy" />
        <span>{index + 1} / 2</span>
      </button>)}
    </div> : null}
  </figure>;
}