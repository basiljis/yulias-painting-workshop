import { useState } from "react";
import { workshopScenarios, type WorkshopGoal } from "@/lib/workshop-scenarios";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowDown, ArrowRight, ArrowUpRight, Plus, X } from "lucide-react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Dialog, DialogClose, DialogDescription, DialogOverlay, DialogPortal, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

import anniversaryBouquet from "@/assets/anniversary-bouquet.webp";
import autumnPark from "@/assets/autumn-park.webp";
import flowerWorld from "@/assets/flower-world.webp";
import eveningCalm from "@/assets/evening-calm.webp";
import redSquare from "@/assets/red-square.webp";
import reflection from "@/assets/reflection.jpg";
import portrait from "@/assets/yulia-prosetskaya.jpg";
import { SiteHeader } from "@/components/SiteHeader";
import { WorkshopForm } from "@/components/WorkshopForm";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Мастерская Юлии Просецкой — ваша картина с художником" },
      {
        name: "description",
        content:
          "Создайте картину для себя, интерьера или в подарок на персональном мастер-классе с художником Юлией Просецкой. Выберите жанр, направление и референсы.",
      },
      {
        property: "og:title",
        content: "Мастерская Юлии Просецкой — ваша картина с художником",
      },
      {
        property: "og:description",
        content:
          "От первого эскиза до собственной картины — в творческой мастерской с профессиональным художником.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const scenarioImages = [anniversaryBouquet, reflection, autumnPark, flowerWorld, eveningCalm, redSquare];
const possibilities = workshopScenarios.map((scenario, index) => ({
  ...scenario, number: String(index + 1).padStart(2, "0"), image: scenarioImages[index],
}));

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
      "Мастер-класс — от 35 000 ₽ за участника. Итоговая стоимость зависит от числа участников, выбранных материалов и сложности замысла; её согласуем до встречи.",
  },
];

function Index() {
  const [selection, setSelection] = useState<{ goal: WorkshopGoal; version: number }>();
  return (
    <div id="top" className="min-h-screen overflow-clip bg-background text-foreground">
      <SiteHeader />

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
                <a href="#request" className="primary-action">
                  Придумать мастер-класс
                  <ArrowRight aria-hidden="true" />
                </a>
                <Dialog>
                  <DialogTrigger asChild>
                    <button type="button" className="outline-action">
                      Подробнее о мастер-классе
                      <ArrowUpRight aria-hidden="true" />
                    </button>
                  </DialogTrigger>
                  <DialogPortal>
                    <DialogOverlay />
                    <DialogPrimitive.Content className="preparation-dialog">
                      <DialogClose className="preparation-dialog-close" aria-label="Закрыть окно">
                        <X aria-hidden="true" />
                      </DialogClose>
                      <DialogTitle className="preparation-dialog-title">Подробнее о мастер-классе</DialogTitle>
                      <DialogDescription className="preparation-dialog-description">
                        Вы создаёте готовую картину с моей помощью за два сеанса по 2,5 часа. — Юлия Просецкая
                      </DialogDescription>
                      <section className="workshop-details-section" aria-labelledby="details-scenarios-title">
                        <p className="section-kicker">Возможности</p>
                        <h2 id="details-scenarios-title">У каждой картины — своя причина.</h2>
                        <div className="preparation-grid">
                          {workshopScenarios.map((scenario) => (
                            <article key={scenario.title}>
                              <p className="section-kicker">{scenario.note}</p>
                              <h3>{scenario.title}</h3>
                              <p className="workshop-details-text">{scenario.text}</p>
                              <DialogClose asChild>
                                <a href="#request" className="text-link" aria-label={`${scenario.title} — перейти к заявке`}
                                  onClick={() => setSelection((current) => ({ goal: scenario.title, version: (current?.version ?? 0) + 1 }))}>
                                  Выбрать этот сценарий <ArrowUpRight aria-hidden="true" />
                                </a>
                              </DialogClose>
                            </article>
                          ))}
                        </div>
                      </section>
                      <section className="workshop-details-section" aria-labelledby="details-preparation-title">
                        <p className="section-kicker">От замысла к картине</p>
                        <h2 id="details-preparation-title">Я подготовлю всё заранее.</h2>
                      <div className="preparation-grid">
                        <article><p className="section-kicker">01 / Ваш запрос</p><h3>Эскиз по вашей идее</h3><p>По вашим задумкам, референсам, предпочтениям и выбранному формату я подготовлю готовый эскиз. Можно задумать и большой холст — 100 × 100 или 200 × 200 см.</p></article>
                        <article><p className="section-kicker">02 / Согласование</p><h3>Утверждаем вместе</h3><p>Мы обсуждаем эскиз и утверждаем его в двустороннем порядке. До начала сессии согласуем образ, палитру и размер будущей картины.</p></article>
                        <article><p className="section-kicker">03 / Подготовка</p><h3>Всё готово к сессии</h3><p>Заранее подготовлю утверждённый эскиз и грунтованный холст с рисунком по нему, этюдник, палитру, кисти и разбавители.</p></article>
                        <article><p className="section-kicker">04 / Два сеанса</p><h3>Ваша готовая картина</h3><p>За два сеанса по 2,5 часа мы создаём готовую картину с моей помощью. В стоимость входят холст или бумага, краски выбранного типа, кисти, палитра и расходные материалы.</p></article>
                      </div>
                      </section>
                    </DialogPrimitive.Content>
                  </DialogPortal>
                </Dialog>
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

          <div className="possibility-grid">
            {possibilities.map((item) => (
              <article key={item.number} className="possibility-card">
                <a href="#request" aria-label={`${item.title} — перейти к заявке`}
                    onClick={() => setSelection((current) => ({ goal: item.title, version: (current?.version ?? 0) + 1 }))}>
                  <div className="possibility-image">
                    <img src={item.image} alt="" loading="lazy" />
                    <span>{item.number}</span>
                  </div>
                  <p className="card-note">{item.note}</p>
                  <p className="card-note">От 35 000 ₽ за участника</p>
                  <h3>{item.title}</h3>
                  <p className="card-description">{item.text}</p>
                  <span className="card-link">
                    Выбрать этот сценарий
                    <ArrowUpRight aria-hidden="true" />
                  </span>
                </a>
              </article>
            ))}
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
          <WorkshopForm selection={selection} />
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
                  <p>{item.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="closing-section">
          <div className="page-shell closing-inner">
            <p className="section-kicker">Ваша картина начинается здесь</p>
            <h2>Давайте придумаем её вместе.</h2>
            <a href="#request" className="light-action">
              Оставить заявку
              <ArrowRight aria-hidden="true" />
            </a>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="page-shell footer-grid">
          <div>
            <span className="footer-monogram">ЮП</span>
            <p>Мастерская Юлии Просецкой</p>
          </div>
          <p>Мастер-классы с профессиональным художником.<br />Ваша идея. Ваши руки. Ваша картина.</p>
          <nav aria-label="Навигация в подвале">
            <a href="#possibilities">Возможности</a>
            <a href="#request">Оставить заявку</a>
            <a href="#artist">О художнице</a>
          </nav>
          <a href="#top" className="footer-top">
            Наверх
            <ArrowUpRight aria-hidden="true" />
          </a>
        </div>
        <div className="page-shell footer-bottom">
          <span>© 2026 Юлия Просецкая</span>
          <span>Живопись · Воображение · Цвет</span>
        </div>
      </footer>
    </div>
  );
}
