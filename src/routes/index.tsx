import { GroupAgenda } from "@/components/GroupAgenda";
import { z } from "zod";
import { useEffect, useRef, useState } from "react";
import { getGroupSessions, getWorkshopTypes } from "@/lib/workshop-dates.functions";
import { estimateWorkshopPrice, formatWorkshopPrice, workshopCardPrice } from "@/lib/workshop-pricing";
import { createFileRoute, Link, useLoaderData } from "@tanstack/react-router";
import {
  ArrowDown, ArrowRight, ArrowUpRight, Gift, Minus, Plus,
} from "lucide-react";

import anniversaryBouquet from "@/assets/anniversary-bouquet.webp";
import autumnPark from "@/assets/autumn-park.webp";
import flowerWorld from "@/assets/flower-world.webp";
import eveningCalm from "@/assets/evening-calm.webp";
import redSquare from "@/assets/red-square.webp";
import reflection from "@/assets/reflection.jpg";
import portrait from "@/assets/yulia-prosetskaya.jpg";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { WorkshopForm } from "@/components/WorkshopForm";
import { UpcomingGroupSessions } from "@/components/UpcomingGroupSessions";
import { GroupScheduleModal } from "@/components/GroupScheduleModal";
import { workshopTicketCount, workshopTicketLimits } from "@/lib/workshop-tickets";
import { groupLast } from "@/lib/group-calendar";
import { groupGoal, isCertificateGoal } from "@/lib/workshop-schema";
import { homeImage, organizationJsonLd, pageHead, personJsonLd, serviceListJsonLd, socialLinksFromMatches, websiteJsonLd } from "@/lib/seo";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  validateSearch: z.object({ date: z.string().optional() }),
  // Расписание групп приходит вместе со страницей, чтобы даты были в исходном HTML.
  loader: async () => {
    const [types, sessions] = await Promise.all([getWorkshopTypes(), getGroupSessions().catch(() => null)]);
    return { types, sessions };
  },
  head: ({ loaderData, matches }) => pageHead({
    title: "Мастерская Юлии Просецкой — ваша картина с художником",
    description:
      "Создайте картину для себя, интерьера или в подарок на персональном мастер-классе с художником Юлией Просецкой. Выберите индивидуальное занятие, встречу для двоих, группу по расписанию или подарочный сертификат.",
    ogDescription: "От первого эскиза до собственной картины — в творческой мастерской с профессиональным художником.",
    path: "/",
    card: "summary_large_image",
    image: { path: homeImage, alt: "Картина Юлии Просецкой «В отражении»" },
    jsonLd: [
      websiteJsonLd(),
      organizationJsonLd(socialLinksFromMatches(matches)),
      personJsonLd(socialLinksFromMatches(matches)),
      ...(loaderData?.types.length ? [serviceListJsonLd(loaderData.types)] : []),
    ],
  }),
  component: Index,
});

const scenarioImages = [anniversaryBouquet, reflection, autumnPark, flowerWorld, eveningCalm, redSquare, anniversaryBouquet];
const questions = [
  {
    question: "Нужно ли уметь рисовать?",
    answer:
      "Нет. Можно прийти без опыта или с уже сформированными навыками. Юлия адаптирует объяснения и степень поддержки под ваш уровень, а вы будете рисовать самостоятельно.",
  },
  {
    question: "Можно прийти вдвоём или с семьёй?",
    answer:
      "Для пары, друзей или родителя с ребёнком есть творческая встреча для двоих. Каждый пишет свою картину. Более крупную семейную или командную встречу можно обсудить с Юлией отдельно.",
  },
  {
    question: "Что делать, если пока нет идеи?",
    answer:
      "Можно записаться без готовой идеи. После подтверждения записи в личном кабинете расскажите о пожеланиях или загрузите примеры картин. Юлия поможет выбрать сюжет, палитру и материалы.",
  },
  {
    question: "Как узнать стоимость и организационные детали?",
    answer:
      "Мастер-класс — от 35 000 ₽ за участника. Это цена стандартного размера; меньшая картина стоит вдвое ниже. Итог рассчитывается по цене выбранного мастер-класса и числу участников. Материалы включены, 1 или 2 дня на выбор не меняют стоимость; можно выбрать открытые Юлией даты или согласовать лично. Для групп по расписанию действует цена выбранного занятия.",
  },
];

function Index() {
  const { date } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { pricePerPerson, scheduleModalEnabled } = useLoaderData({ from: "__root__" });
  const { types, sessions } = Route.useLoaderData();
  const possibilities = [...types.filter((type) => isCertificateGoal(type.goal)), ...groupLast(types.filter((type) => !isCertificateGoal(type.goal)), groupGoal)].map((type, index) => ({
    ...type, title: type.goal, number: String(index + 1).padStart(2, "0"), image: type.image ?? scenarioImages[index % scenarioImages.length],
  }));
  const groupSlug = possibilities.find((item) => item.goal === groupGoal)?.slug;
  const shown = possibilities;
  const [selection, setSelection] = useState<{ goal: string; version: number; count?: number }>();
  const [ticketCounts, setTicketCounts] = useState<Record<string, number>>({});
  const bookingRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const footer = document.querySelector(".site-footer");
    const request = document.getElementById("request");
    const button = bookingRef.current;
    if (!footer || !request || !button) return;
    const visibleSections = new Set<Element>();
    const updateVisibility = () => {
      const hidden = window.scrollY <= 100 || visibleSections.size > 0;
      button.toggleAttribute("data-hidden", hidden);
      button.toggleAttribute("inert", hidden);
    };
    updateVisibility();
    window.addEventListener("scroll", updateVisibility, { passive: true });
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visibleSections.add(entry.target);
          else visibleSections.delete(entry.target);
        }
        updateVisibility();
      },
      { threshold: 0 },
    );
    observer.observe(footer);
    observer.observe(request);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", updateVisibility);
    };
  }, []);

  return (
    <div id="top" className="workshop-page min-h-screen overflow-clip bg-background text-foreground">
      <SiteHeader />
      <GroupScheduleModal enabled={scheduleModalEnabled && Boolean(groupSlug)} sessions={sessions ?? []} slug={groupSlug ?? ""} />

      <main>
        <section className="hero-section page-shell" aria-labelledby="hero-title">
          <div className="hero-meta">
            <span><i /> Мастер-классы с художником</span>
            <span>01 / Ваша картина</span>
          </div>

          <div className="hero-grid">
            <figure className="hero-art reveal-up">
              <div className="hero-image-frame">
                <img
                  src={reflection}
                  alt="Картина Юлии Просецкой «В отражении»"
                  fetchPriority="high"
                />
              </div>
              <figcaption>
                <span>Юлия Просецкая</span>
                <span>«В отражении» · 2020</span>
              </figcaption>
            </figure>

            <div className="hero-copy reveal-up reveal-delay">
              <p className="section-kicker">Живопись · Воображение · Ваш опыт</p>
              <h1 id="hero-title">
                Картина, которую вы создадите <em>сами.</em>
              </h1>
              <p className="hero-lead">
                На персональном мастер-классе с Юлией Просецкой — от первого эскиза до
                финального мазка. По вашему референсу или на основе картины художника.
              </p>
              <div className="hero-actions">
                <a href="#request" className="primary-action" data-track="cta_click" data-track-place="hero">
                  Записаться на мастер-класс
                  <ArrowRight aria-hidden="true" />
                </a>
                <a href="#workshop-details" className="outline-action">
                  Подробнее о мастер-классе
                  <ArrowDown aria-hidden="true" />
                </a>
              </div>
              <div className="hero-artist-link">
                <a href="#artist" className="text-link">
                  Познакомиться с Юлией
                  <ArrowUpRight aria-hidden="true" />
                </a>
              </div>
              <div className="hero-footnote">
                <span>Без опыта</span>
                <span>Индивидуально</span>
                <span>Вдвоём или в группе</span>
              </div>
            </div>
          </div>

          <a href="#possibilities" className="scroll-cue" aria-label="Перейти к возможностям">
            <span>Выберите свой формат</span>
            <ArrowDown aria-hidden="true" />
          </a>
        </section>

        <section id="workshop-details" className="workshop-details-intro manifesto-section" aria-labelledby="workshop-details-title">
          <div className="page-shell workshop-details-inner">
            <h2 id="workshop-details-title" className="section-kicker">Подробнее о мастер-классе</h2>
            <div>
              <blockquote>У каждой картины — своя причина.</blockquote>
              <p className="workshop-details-lede">
                Не обязательно становиться художником, чтобы пройти этот путь. Достаточно
                желания попробовать, создать или подарить.
              </p>
              <p className="workshop-details-author">— Юлия Просецкая</p>
            </div>
          </div>
        </section>

        <section id="possibilities" className="possibilities-section page-shell">
          <div className="section-heading-row">
            <div>
              <p className="section-kicker">02 / Возможности</p>
              <h2>У каждой картины — своя причина.</h2>
            </div>
            <p>
              Не обязательно становиться художником, чтобы пройти этот путь. Достаточно
              желания попробовать, создать или подарить.
            </p>
          </div>

          <div className="format-agenda">
            {shown.map((item) => {
              const limits = workshopTicketLimits(item.goal, item.maxParticipants);
              const count = workshopTicketCount(item.goal, item.maxParticipants, ticketCounts[item.slug] ?? limits.min);
              return (
              <article key={item.number} className={`format-agenda-row${isCertificateGoal(item.goal) ? " format-certificate" : ""}`} aria-labelledby={`scenario-${item.number}`}>
                <Link to="/workshops/$slug" params={{ slug: item.slug }} className="format-agenda-image" aria-label={`${item.title} — посмотреть мастер-класс`}>
                  {isCertificateGoal(item.goal) ? <div className="format-certificate-mark"><Gift aria-hidden="true" /><span>Подарите<br />вдохновение</span></div> : <><img src={item.image} alt={item.title} loading="lazy" /><span>{item.number}</span></>}
                </Link>
                <div className="format-agenda-copy">
                  <p className="card-note">{isCertificateGoal(item.goal) ? "Подарочный сертификат" : item.note}</p>
                  <h3 id={`scenario-${item.number}`}>{item.title}</h3>
                  <p className="card-description">{item.description}</p>
                  <p className="format-agenda-meta">{item.capacityText}</p>
                  {item.goal !== groupGoal ? <p className="upload-hint">Меньшая картина — от {formatWorkshopPrice(item.price / 2)}. 1 день — около 6 часов; 2 дня — примерно по 3,5 часа.</p> : null}
                  {item.goal === groupGoal ? <UpcomingGroupSessions slug={item.slug} initialSessions={sessions} /> : null}
                </div>
                <div className="format-agenda-actions">
                  <p className="format-agenda-price">{workshopCardPrice(item.price)}</p>
                  {limits.max > limits.min ? <div className="ticket-counter" role="group" aria-label={`Количество билетов: ${item.title}`}>
                    <button type="button" aria-label="Уменьшить количество" disabled={count <= limits.min} onClick={() => setTicketCounts((current) => ({ ...current, [item.slug]: count - 1 }))}><Minus aria-hidden="true" /></button>
                    <output aria-label="Количество билетов">{count}</output>
                    <button type="button" aria-label="Увеличить количество" disabled={count >= limits.max} onClick={() => setTicketCounts((current) => ({ ...current, [item.slug]: count + 1 }))}><Plus aria-hidden="true" /></button>
                  </div> : null}
                  <p className="format-ticket-total" role="status">Итого от {formatWorkshopPrice(estimateWorkshopPrice(item.goal, count, item.price))} · {count} {count === 1 ? "билет" : "билета"}</p>
                  <a href="#request" className="primary-action card-choose" aria-label={`${item.title} — выбрать этот сценарий`}
                    {...(isCertificateGoal(item.goal) ? { "data-track": "certificate_click", "data-track-place": "cards", "data-track-service": item.title } : {})}
                    onClick={() => setSelection((current) => ({ goal: item.title, count, version: (current?.version ?? 0) + 1 }))}>
                    {isCertificateGoal(item.goal) ? "Купить сертификат" : "Купить билет"}
                    {isCertificateGoal(item.goal) ? <Gift aria-hidden="true" /> : <ArrowUpRight aria-hidden="true" />}
                  </a>
                  <Link to="/workshops/$slug" params={{ slug: item.slug }} className="outline-action" aria-label={`${item.title} — подробнее`}>
                    Подробнее <ArrowUpRight aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );})}
          </div>

        </section>

        <section className="workshop-preparation-section page-shell" aria-labelledby="details-preparation-title">
          <p className="section-kicker">От замысла к картине</p>
          <h2 id="details-preparation-title">Я подготовлю всё заранее.</h2>
                      <div className="preparation-grid">
                        <article><p className="section-kicker">01 / Ваш запрос</p><h3>Эскиз по вашей идее</h3><p>По вашим задумкам, референсам, предпочтениям и выбранному формату я подготовлю готовый эскиз. Можно задумать и большой холст — 100 × 100 или 200 × 200 см.</p></article>
                        <article><p className="section-kicker">02 / Согласование</p><h3>Утверждаем вместе</h3><p>Мы обсуждаем эскиз и утверждаем его в двустороннем порядке. До начала сессии согласуем образ, палитру и размер будущей картины. Можно выбрать меньший холст: каждая сторона вдвое меньше, например 100 × 100 см → 50 × 50 см, и стоимость вдвое ниже.</p></article>
                        <article><p className="section-kicker">03 / Подготовка</p><h3>Всё готово к сессии</h3><p>Заранее подготовлю утверждённый эскиз и грунтованный холст с рисунком по нему, этюдник, палитру, кисти и разбавители.</p></article>
                        <article><p className="section-kicker">04 / В вашем ритме</p><h3>Ваша готовая картина</h3><p>За 1 день около 6 часов или за 2 дня примерно по 3,5 часа мы создаём готовую картину с моей помощью. Для индивидуального занятия, семьи или команды можно выбрать свободную дату, если Юлия открыла её в панели; иначе согласуем лично. Предусмотрены перерывы на кофе и еду. В стоимость входят холст или бумага, краски выбранного типа, кисти, палитра и расходные материалы.</p></article>
                      </div>
        </section>

        <section className="manifesto-section">
          <div className="page-shell manifesto-inner">
            <p className="section-kicker">Принцип мастерской</p>
            <blockquote>
              «Не повторять картину, а найти <em>свой образ</em> — с поддержкой художника».
            </blockquote>
            <p>
              Вы принимаете творческие решения и рисуете сами. Юлия направляет, объясняет
              и помогает увидеть новые возможности в работе.
            </p>
          </div>
        </section>

        <section id="agenda" className="page-shell home-agenda" aria-labelledby="agenda-title">
          <div className="section-heading-row"><div><p className="section-kicker">Афиша мастерской</p><h2 id="agenda-title">Ближайшие мастер-классы.</h2></div>
            <p>Выберите тему, день и число участников. Пример картины показан целиком; все подробности — на странице занятия.</p></div>
          <GroupAgenda sessions={sessions ?? []} slug={groupSlug} date={date ?? ""}
            onDate={(value) => void navigate({ to: ".", replace: true, resetScroll: false, search: value ? { date: value } : {} })} />
        </section>

        <section id="request" className="request-section page-shell" aria-labelledby="request-title">
          <div className="section-heading-row request-heading">
            <div>
              <p className="section-kicker">03 / Ваш мастер-класс</p>
              <h2 id="request-title">Начните с замысла.</h2>
            </div>
            <p>
              Выберите формат, дни и размер картины, оставьте контакт. После подтверждения
              записи в личном кабинете можно будет рассказать о замысле и загрузить
              референсы или фотографии интерьера.
            </p>
          </div>
          <WorkshopForm selection={selection} basePrice={pricePerPerson} types={types} />
        </section>

        <section id="artist" className="artist-section page-shell" aria-labelledby="artist-title">
          <div className="artist-grid">
            <figure className="artist-portrait">
              <img src={portrait} alt="Художница Юлия Просецкая" loading="lazy" />
              <figcaption>Юлия Просецкая · художник</figcaption>
            </figure>
            <div className="artist-copy">
              <p className="section-kicker">04 / Рядом с вами</p>
              <h2 id="artist-title">Юлия Просецкая</h2>
              <p className="artist-intro">
                Профессиональный художник, для которой живопись — способ исследовать
                природу, человека и пространство воображения.
              </p>
              <p>
                Юлия родилась в Потсдаме в 1985 году, начала заниматься живописью с четырёх
                лет. В 2009 году окончила факультет живописи МГАХИ имени В. И. Сурикова.
              </p>
              <p>
                Член Союза художников России и Московского союза художников. Участница
                выставок в Новой Третьяковке, лауреат выставки «Молодость России».
                Работает с живописью, интерьерами, масштабными арт-проектами и декорациями для кино.
              </p>
              <ul className="artist-milestones" aria-label="Профессиональная биография">
                <li><strong>2007</strong><span>Золотая медаль Российской академии художеств за успехи в учёбе.</span></li>
                <li><strong>2009</strong><span>Факультет живописи МГАХИ им. В. И. Сурикова. В 2015 году — педагогическое образование по дизайну и искусству в МГПУ.</span></li>
                <li><strong>2010</strong><span>Персональная выставка «С любовью к России» в Государственном музее А. С. Пушкина на Старом Арбате.</span></li>
                <li><strong>2021</strong><span>Автор и исполнитель арт-проекта в спорткомплексе «Лужники».</span></li>
                <li><strong>2022</strong><span>Участие в выставке «Москва — Санкт-Петербург» в Новой Третьяковке.</span></li>
              </ul>
              <p>Среди спецпроектов — художественные декорации и живописный реквизит для сериала «Годунов», росписи стен и работы для гостиниц.</p>
              <a
                href="https://prosetskaya.ru/"
                target="_blank"
                rel="noreferrer"
                className="outline-action"
              >
                Посмотреть галерею Юлии
                <ArrowUpRight aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>

        <section id="questions" className="questions-section page-shell" aria-labelledby="questions-title">
          <div className="questions-grid">
            <div className="questions-intro">
              <p className="section-kicker">05 / Перед началом</p>
              <h2 id="questions-title">Можно спросить.</h2>
              <p>А если вашего вопроса нет в списке, опишите его в комментарии к заявке.</p>
              <a href="#request" className="text-link">
                Задать свой вопрос
                <ArrowUpRight aria-hidden="true" />
              </a>
            </div>
            <div className="faq-list">
              {questions.map((item, index) => (
                <details key={item.question} open={index === 0}>
                  <summary>
                    <span>0{index + 1}</span>
                    <strong>{item.question}</strong>
                    <Plus aria-hidden="true" />
                  </summary>
                  <p>{item.question === "Как узнать стоимость и организационные детали?" ? `Стандартная картина — от ${formatWorkshopPrice(pricePerPerson)} за участника, меньшая — от ${formatWorkshopPrice(pricePerPerson / 2)}. Для конкретного мастер-класса действует его цена, для группы — цена выбранного занятия. Материалы включены; 1 или 2 дня на выбор не меняют стоимость. Если Юлия открыла свободные даты, можно выбрать первую встречу; иначе согласуем даты лично.` : item.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="closing-section">
          <div className="page-shell closing-inner">
            <p className="section-kicker">Ваша картина начинается здесь</p>
            <h2>Давайте придумаем её вместе.</h2>
            <a href="#request" className="light-action" data-track="cta_click" data-track-place="closing">
              Оставить заявку
              <ArrowRight aria-hidden="true" />
            </a>
          </div>
        </section>
      </main>

      <a ref={bookingRef} href="#request" className="primary-action floating-workshop-booking" data-hidden="" inert data-track="cta_click" data-track-place="floating">
        Записаться на мастер-класс
        <ArrowRight aria-hidden="true" />
      </a>

      <SiteFooter />
    </div>
  );
}
