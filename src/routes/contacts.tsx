import { studioAddress } from "@/lib/seo";
import { createFileRoute, useLoaderData } from "@tanstack/react-router";

import { ArrowUpRight, Instagram, MapPin, MessageCircle, Phone, Send } from "lucide-react";
import { ContactMessageDialog } from "@/components/ContactMessageDialog";

import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

import { legalHead } from "@/components/LegalPage";
import { contactsImage, organizationJsonLd, socialLinksFromMatches } from "@/lib/seo";

export const Route = createFileRoute("/contacts")({
  staticData: { sitemap: true },
  head: ({ matches }) => legalHead("Контакты и реквизиты", "Как связаться с Юлией Просецкой и реквизиты для оплаты мастер-класса.", "/contacts", [organizationJsonLd(socialLinksFromMatches(matches), { withAddress: true })], { path: contactsImage, alt: "Художница Юлия Просецкая" }),
  component: ContactsPage,
});

function ContactsPage() {
  const { directions, socialLinks } = useLoaderData({ from: "__root__" });
  return (
    <div id="top" className="contacts-screen bg-background text-foreground">
      <SiteHeader />
      <main className="page-shell contacts-page">
        <header className="contacts-heading">
          <div><p className="section-kicker">Мастерская Юлии Просецкой</p><h1>Контакты и реквизиты</h1></div>
          <p>Для вашей идеи всегда найдётся место.<br />Приходите в мастерскую или напишите Юлии.</p>
        </header>

        <nav className="contacts-section-nav" aria-label="Разделы контактов">
          <a href="#contact-details">Контактные данные <ArrowUpRight aria-hidden="true" /></a>
          <a href="#payment-details">Реквизиты для оплаты <ArrowUpRight aria-hidden="true" /></a>
        </nav>
        <section id="contact-details" className="contacts-data" aria-labelledby="contacts-data-title">
        <h2 id="contacts-data-title" className="contacts-section-title">Контактные данные</h2>

        <section className="contacts-location" aria-labelledby="contacts-location-title">
          <div className="contacts-location-copy">
            <p className="section-kicker">01 / Встреча в мастерской</p>
            <h2 id="contacts-location-title">Будем рядом.</h2>
            <div className="contacts-address"><MapPin aria-hidden="true" /><p>Москва<br /><strong>{studioAddress.streetAddress}</strong></p></div>
            <p className="contacts-muted">Мастер-классы, индивидуальные проекты и сотрудничество. Посещение мастерской — по предварительной записи.</p>
            <a className="contacts-text-link" href="https://yandex.ru/maps/?text=Москва%2C%20Малый%20Каковинский%20переулок%2C%203" target="_blank" rel="noreferrer">Открыть адрес в Яндекс Картах <ArrowUpRight aria-hidden="true" /></a>
            {directions.trim() ? <div className="contacts-directions" aria-label="Как пройти на мастер-класс"><h3>Как пройти на мастер-класс</h3><p>{directions}</p></div> : null}
          </div>
          <iframe title="Мастерская Юлии Просецкой на Яндекс Картах"
            src="https://yandex.ru/map-widget/v1/?text=%D0%9C%D0%BE%D1%81%D0%BA%D0%B2%D0%B0%2C%20%D0%9C%D0%B0%D0%BB%D1%8B%D0%B9%20%D0%9A%D0%B0%D0%BA%D0%BE%D0%B2%D0%B8%D0%BD%D1%81%D0%BA%D0%B8%D0%B9%20%D0%BF%D0%B5%D1%80%D0%B5%D1%83%D0%BB%D0%BE%D0%BA%2C%203&z=17"
            loading="lazy" referrerPolicy="no-referrer" allowFullScreen />
        </section>

        <div className="contacts-conversation">
          <section className="contacts-connect" aria-labelledby="contacts-connect-title">
            <p className="section-kicker">02 / На связи</p>
            <h2 id="contacts-connect-title">Начнём<br />с разговора.</h2>
            <p className="contacts-muted">Вопрос о мастер-классе, идея для картины или предложение о сотрудничестве — расскажите, что вас вдохновляет.</p>
            <nav className="contact-icons" aria-label="Связаться с Юлией">
              <a href="tel:+79091565640" aria-label="Позвонить Юлии" title="Позвонить Юлии"><Phone aria-hidden="true" /></a>
              {socialLinks.telegram ? <a href={socialLinks.telegram} target="_blank" rel="noreferrer" aria-label="Telegram" title="Telegram"><Send aria-hidden="true" /></a> : null}
              {socialLinks.instagram ? <a href={socialLinks.instagram} target="_blank" rel="noreferrer" aria-label="Instagram" title="Instagram"><Instagram aria-hidden="true" /></a> : null}
              {socialLinks.whatsapp ? <a href={socialLinks.whatsapp} target="_blank" rel="noreferrer" aria-label="WhatsApp" title="WhatsApp"><MessageCircle aria-hidden="true" /></a> : null}
            </nav>
            <a className="contacts-text-link" href="https://prosetskaya.ru/" target="_blank" rel="noreferrer">Галерея художника <ArrowUpRight aria-hidden="true" /></a>
          </section>
          <ContactMessageDialog inline />
        </div>
        </section>

        <section id="payment-details" className="contacts-requisites" aria-labelledby="contacts-requisites-title">
          <div><p className="section-kicker">03 / Для оплаты</p><h2 id="contacts-requisites-title">Реквизиты</h2><p className="contacts-muted">Оплата по счёту, в том числе на юридическое лицо, — по запросу.</p></div>
          <div className="contacts-requisites-grid">
            <div><h3>Получатель</h3><dl>
              <div><dt>ИП</dt><dd>Просецкая Юлия Викторовна</dd></div>
              <div><dt>ИНН</dt><dd>400489570194</dd></div>
              <div><dt>ОГРНИП</dt><dd>314774610501033</dd></div>
              <div><dt>Карта</dt><dd>2204 8802 0522 0432</dd></div>
            </dl></div>
            <div><h3>Банковские данные</h3><dl>
              <div><dt>Банк</dt><dd>Ярославский филиал ПАО «Промсвязьбанк»</dd></div>
              <div><dt>БИК</dt><dd>047888760</dd></div>
              <div><dt>Корр. счёт</dt><dd>30101810300000000760</dd></div>
              <div><dt>Расчётный счёт</dt><dd>40802810602000119645</dd></div>
            </dl></div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
