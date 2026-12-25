import { useEffect, useRef, useState } from "react";
import { matchesFilters, matchesSearch, workshopFilterGroups } from "@/lib/workshop-types";
import { getGroupSessions, getWorkshopTypes } from "@/lib/workshop-dates.functions";
import { formatWorkshopPrice, workshopCardPrice } from "@/lib/workshop-pricing";
import { createFileRoute, Link, useLoaderData } from "@tanstack/react-router";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  ArrowDown, ArrowRight, ArrowUpRight, ChevronDown, Gift, GraduationCap, Image as ImageIcon, type LucideIcon, Plus, Search,
  Signal, SlidersHorizontal, Sofa, Sprout, Target, User, Users, UsersRound,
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
import { groupLast } from "@/lib/group-calendar";
import { groupGoal } from "@/lib/workshop-schema";
import { homeImage, organizationJsonLd, pageHead, personJsonLd, serviceListJsonLd, socialLinksFromMatches, websiteJsonLd } from "@/lib/seo";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  // Расписание групп приходит вместе со страницей, чтобы даты были в исходном HTML.
  loader: async () => {
    const [types, sessions] = await Promise.all([getWorkshopTypes(), getGroupSessions().catch(() => null)]);
    return { types, sessions };
  },
  head: ({ loaderData, matches }) => pageHead({
    title: "Мастерская Юлии Просецкой — ваша картина с художником",
    description:
      "Создайте картину для себя, интерьера или в подарок на персональном мастер-классе с художником Юлией Просецкой. Выберите жанр, направление и референсы.",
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
      "Да, до пяти участников. В заявке выберите подходящий формат — индивидуально, с партнёром, семьёй или друзьями. Общий замысел и детали участия можно обсудить до встречи.",
  },
  {
    question: "Что делать, если пока нет идеи?",
    answer:
      "Выберите одну из работ Юлии как отправную точку или отметьте, что вам нужен совет. Художник поможет определиться с направлением, жанром и образом будущей картины.",
  },
  {
    question: "Как узнать стоимость и организационные детали?",
    answer:
      "Мастер-класс — от 35 000 ₽ за участника. Это цена стандартного размера; меньшая картина стоит вдвое ниже. Итог рассчитывается по цене выбранного мастер-класса и числу участников. Материалы включены, 1 или 2 дня на выбор не меняют стоимость; можно выбрать открытые Юлией даты или согласовать лично. Для групп по расписанию действует цена выбранного занятия.",
  },
];

const filterGroupIcons: Record<string, LucideIcon> = { "Формат": Users, "Уровень": Signal, "Задача": Target };
const filterTagIcons: Record<string, LucideIcon> = {
  "Индивидуальный": User, "Для семьи": Users, "Групповой": UsersRound, "Для новичков": Sprout, "Продвинутый": GraduationCap,
  "По своему референсу": ImageIcon, "Для интерьера": Sofa, "В подарок": Gift, "Для себя": User,
};

function Index() {
  const { pricePerPerson, scheduleModalEnabled } = useLoaderData({ from: "__root__" });
  const { types, sessions } = Route.useLoaderData();
  const possibilities = groupLast(groupLast(types, groupGoal), "Мастер-класс в подарок").map((type, index) => ({
    ...type, title: type.goal, number: String(index + 1).padStart(2, "0"), image: type.image ?? scenarioImages[index % scenarioImages.length],
  }));
  const groupSlug = possibilities.find((item) => item.goal === groupGoal)?.slug;
  const [filters, setFilters] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const shown = possibilities.filter((item) => matchesFilters(item.tags, filters) && matchesSearch(item, search));
  const [selection, setSelection] = useState<{ goal: string; version: number }>();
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
                <span>Вдвоём или семьёй</span>
              </div>
            </div>
          </div>

          <a href="#possibilities" className="scroll-cue" aria-label="Перейти к возможностям">
            <span>Выберите свой сценарий</span>
            <ArrowDown aria-hidden="true" />
          </a>
        </section>

        <section id="workshop-details" className="workshop-details-intro manifesto-section" aria-labelledby="workshop-details-title">
          <div className="page-shell workshop-details-inner">
            <h2 id="workshop-details-title" className="section-kicker">Подробнее о мастер-классе</h2>
            <div>
              <blockquote>Вы создаёте готовую картину с моей помощью за <em>1 или 2 дня на выбор.</em></blockquote>
              <p className="workshop-details-author">— Юлия Просецкая</p>
            </div>
          </div>
        </section>

        <section id="possibilities" className="possibilities-section page-shell">
          <div className="section-heading-row">
            <div>
              <p className="section-kicker">02 / Возможности</p>
              <h2>У каждой картины —<br />своя причина.</h2>
            </div>
            <p>
              Не обязательно становиться художником, чтобы пройти этот путь. Достаточно
              желания попробовать, создать или подарить.
            </p>
          </div>

          <div className="possibility-filters" role="search" aria-label="Подобрать мастер-класс">
            {workshopFilterGroups.map((group) => {
              const GroupIcon = filterGroupIcons[group.label] ?? SlidersHorizontal;
              const chosen = group.tags.filter((tag) => filters.includes(tag)).length;
              return (
                <DropdownMenu key={group.label}>
                  <DropdownMenuTrigger className="possibility-filter" data-active={chosen ? "" : undefined}
                    aria-label={chosen ? `${group.label}, выбрано: ${chosen}` : group.label}>
                    <GroupIcon aria-hidden="true" />
                    <span>{group.label}</span>
                    {chosen ? <span className="possibility-filter-count" aria-hidden="true">{chosen}</span> : null}
                    <ChevronDown aria-hidden="true" className="possibility-filter-chevron" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="possibility-filter-menu">
                    {group.tags.map((tag) => {
                      const TagIcon = filterTagIcons[tag] ?? SlidersHorizontal;
                      return (
                        <DropdownMenuCheckboxItem key={tag} checked={filters.includes(tag)} onSelect={(event) => event.preventDefault()}
                          onCheckedChange={(checked) => setFilters((current) => checked ? [...current, tag] : current.filter((item) => item !== tag))}>
                          <TagIcon aria-hidden="true" />{tag}
                        </DropdownMenuCheckboxItem>
                      );
                    })}
                  </DropdownMenuContent>
                </DropdownMenu>
              );
            })}
            <label className="possibility-search">
              <Search aria-hidden="true" />
              <span className="sr-only">Поиск мастер-класса</span>
              <input type="search" value={search} placeholder="Поиск: подарок, интерьер, группа…" maxLength={80}
                onChange={(event) => setSearch(event.target.value)} />
            </label>
            {filters.length || search.trim() ? (
              <button type="button" className="possibility-filter-reset" onClick={() => { setFilters([]); setSearch(""); }}>Сбросить</button>
            ) : null}
          </div>
          <p className="sr-only" role="status">Показано мастер-классов: {shown.length}</p>
          {shown.length === 0 ? (
            <p className="possibility-empty">По такому запросу мастер-класса пока нет. Измените поиск, снимите один из фильтров или опишите свою идею в заявке — Юлия подберёт формат.</p>
          ) : null}

          <div className="possibility-grid">
            {shown.map((item) => item.goal === "Мастер-класс в подарок" ? (
              <article key={item.number} className="possibility-card possibility-certificate" aria-labelledby={`scenario-${item.number}`}>
                <div className="certificate-title">
                  <Gift aria-hidden="true" />
                  <p className="card-note">Подарочный сертификат</p>
                  <h3 id={`scenario-${item.number}`}>{item.title}</h3>
                </div>
                <div className="certificate-copy">
                  <p className="card-description">{item.description}</p>
                  <div className="card-pricing"><p>{workshopCardPrice(item.price)}</p><span>{item.capacityText}</span></div>
                  <p className="upload-hint">Меньшая картина — от {formatWorkshopPrice(item.price / 2)}. 1 день — около 6 часов; 2 дня — примерно по 3,5 часа.</p>
                </div>
                <div className="certificate-actions">
                  <Link to="/workshops/$slug" params={{ slug: item.slug }} className="scenario-details-trigger" aria-label={`${item.title} — подробнее`}>
                    Подробнее <ArrowUpRight aria-hidden="true" />
                  </Link>
                  <a href="#request" className="primary-action card-choose" aria-label={`${item.title} — выбрать этот сценарий`}
                    data-track="certificate_click" data-track-place="cards" data-track-service={item.title}
                    onClick={() => setSelection((current) => ({ goal: item.title, version: (current?.version ?? 0) + 1 }))}>
                    Подарить мастер-класс <Gift aria-hidden="true" />
                  </a>
                </div>
              </article>
            ) : (
              <article key={item.number} className={`possibility-card${item.title === "Записаться в группу" ? " possibility-group-banner" : item.title === "Мастер-класс в подарок" ? " possibility-certificate" : ""}`} aria-labelledby={`scenario-${item.number}`}>
                <a href="#request" aria-label={`${item.title} — перейти к заявке`}
                    onClick={() => setSelection((current) => ({ goal: item.title, version: (current?.version ?? 0) + 1 }))}>
                  <div className="possibility-image">
                    <img src={item.image} alt="" loading="lazy" />
                    <span>{item.number}</span>
                  </div>
                </a>
                <p className="card-note">{item.note}</p>
                <h3 id={`scenario-${item.number}`}>{item.title}</h3>
                <p className="card-description">{item.description}</p>
                <div className="card-pricing">
                  <p>{workshopCardPrice(item.price)}</p>
                  <span>{item.capacityText}</span>
                </div>
                {item.goal !== groupGoal ? <p className="upload-hint">Меньшая картина — от {formatWorkshopPrice(item.price / 2)}. 1 день — около 6 часов; 2 дня — примерно по 3,5 часа.</p> : null}
                {item.goal === groupGoal ? <UpcomingGroupSessions slug={item.slug} initialSessions={sessions} /> : null}
                <Link to="/workshops/$slug" params={{ slug: item.slug }} className="scenario-details-trigger"
                    aria-label={`${item.title} — подробнее`}>
                  Подробнее <ArrowUpRight aria-hidden="true" />
                </Link>
                <a href="#request" className="primary-action card-choose" aria-label={`${item.title} — выбрать этот сценарий`}
                    onClick={() => setSelection((current) => ({ goal: item.title, version: (current?.version ?? 0) + 1 }))}>
                  {item.title === "Записаться в группу" ? "Записаться в группу" : "Выбрать этот сценарий"}
                  <ArrowUpRight aria-hidden="true" />
                </a>
              </article>
            ))}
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

        <section id="request" className="request-section page-shell" aria-labelledby="request-title">
          <div className="section-heading-row request-heading">
            <div>
              <p className="section-kicker">03 / Ваш мастер-класс</p>
              <h2 id="request-title">Начните с замысла.</h2>
            </div>
            <p>
              Пять коротких шагов. Можно выбрать работу Юлии, загрузить свои референсы или
              просто описать идею словами. Для картины в интерьер приложите фото комнаты —
              оно поможет подобрать цветовую палитру.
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
                Член Союза художников России, Московского союза художников и Творческого
                союза художников. Работы находятся в частных коллекциях России, США, Китая,
                Сингапура, Германии и Франции.
              </p>
              <div className="artist-facts">
                <div>
                  <strong>2009</strong>
                  <span>МГАХИ им. В. И. Сурикова<br />Факультет живописи</span>
                </div>
                <div>
                  <strong>571</strong>
                  <span>работа представлена<br />в галерее художника</span>
                </div>
              </div>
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
