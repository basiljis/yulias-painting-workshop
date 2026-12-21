import { createFileRoute, useLoaderData } from "@tanstack/react-router";

import { Instagram, MessageCircle, Phone, Send } from "lucide-react";
import { ContactMessageDialog } from "@/components/ContactMessageDialog";

import { LegalPage, legalHead } from "@/components/LegalPage";

export const Route = createFileRoute("/contacts")({
  head: () => legalHead("Контакты и реквизиты", "Как связаться с Юлией Просецкой и реквизиты для оплаты мастер-класса."),
  component: ContactsPage,
});

function ContactsPage() {
  const { directions, socialLinks } = useLoaderData({ from: "__root__" });
  return (
    <LegalPage kicker="Мастерская" title="Контакты">
      <h2>Мастерская Юлии Просецкой</h2>
      <p>Москва, Малый Каковинский переулок, 3</p>
      <p>Мастер-классы, индивидуальные проекты и сотрудничество. Посещение мастерской — по предварительной записи.</p>
      <iframe
        title="Мастерская Юлии Просецкой на Яндекс Картах"
        src="https://yandex.ru/map-widget/v1/?text=%D0%9C%D0%BE%D1%81%D0%BA%D0%B2%D0%B0%2C%20%D0%9C%D0%B0%D0%BB%D1%8B%D0%B9%20%D0%9A%D0%B0%D0%BA%D0%BE%D0%B2%D0%B8%D0%BD%D1%81%D0%BA%D0%B8%D0%B9%20%D0%BF%D0%B5%D1%80%D0%B5%D1%83%D0%BB%D0%BE%D0%BA%2C%203&z=17"
        className="w-full h-80 border-0 my-6"
        loading="lazy"
        referrerPolicy="no-referrer"
        allowFullScreen
      />
      <p><a href="https://yandex.ru/maps/?text=Москва%2C%20Малый%20Каковинский%20переулок%2C%203" target="_blank" rel="noreferrer">Открыть адрес в Яндекс Картах</a></p>
      <nav className="contact-icons" aria-label="Связаться с Юлией">
        <a href="tel:+79091565640" aria-label="Позвонить Юлии" title="Позвонить Юлии"><Phone aria-hidden="true" /></a>
        {socialLinks.telegram ? <a href={socialLinks.telegram} target="_blank" rel="noreferrer" aria-label="Telegram" title="Telegram"><Send aria-hidden="true" /></a> : null}
        {socialLinks.instagram ? <a href={socialLinks.instagram} target="_blank" rel="noreferrer" aria-label="Instagram" title="Instagram"><Instagram aria-hidden="true" /></a> : null}
        {socialLinks.whatsapp ? <a href={socialLinks.whatsapp} target="_blank" rel="noreferrer" aria-label="WhatsApp" title="WhatsApp"><MessageCircle aria-hidden="true" /></a> : null}
      </nav>
      <ContactMessageDialog inline />
      <p><a href="https://prosetskaya.ru/" target="_blank" rel="noreferrer">Галерея художника</a></p>
      {directions.trim() ? <section aria-label="Как пройти на мастер-класс">
        <h2>Как пройти на мастер-класс</h2>
        <p className="whitespace-pre-line">{directions}</p>
      </section> : null}
      <h2>Реквизиты</h2>
      <p>ИП Просецкая Юлия Викторовна · ИНН 400489570194 · ОГРНИП 314774610501033</p>
      <ul>
        <li>Банк получателя: Ярославский филиал ПАО «Промсвязьбанк»</li>
        <li>БИК 047888760</li>
        <li>Корр. счёт 30101810300000000760</li>
        <li>Получатель: Просецкая Юлия Викторовна</li>
        <li>Расчётный счёт 40802810602000119645</li>
        <li>Банковская карта: 2204 8802 0522 0432</li>
        <li>Оплата по счёту, в том числе на юридическое лицо, — по запросу</li>
      </ul>
    </LegalPage>
  );
}
