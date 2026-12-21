import { createFileRoute, useLoaderData } from "@tanstack/react-router";

import { LegalPage, legalHead } from "@/components/LegalPage";

export const Route = createFileRoute("/contacts")({
  head: () => legalHead("Контакты и реквизиты", "Как связаться с Юлией Просецкой и реквизиты для оплаты мастер-класса."),
  component: ContactsPage,
});

function ContactsPage() {
  const { directions } = useLoaderData({ from: "__root__" });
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
      <ul>
        <li>Telegram: <a href="https://t.me/Pro_yuliaaa" target="_blank" rel="noreferrer">@Pro_yuliaaa</a></li>
        <li>Instagram: <a href="https://www.instagram.com/yulia_prosetskaya/" target="_blank" rel="noreferrer">@yulia_prosetskaya</a></li>
        <li>WhatsApp: <a href="https://wa.me/79091565640" target="_blank" rel="noreferrer">+7 909 156-56-40</a></li>
        <li>Почта: <a href="mailto:prosetskaya.juliya@gmail.com">prosetskaya.juliya@gmail.com</a></li>
        <li>Галерея художника: <a href="https://prosetskaya.ru/" target="_blank" rel="noreferrer">prosetskaya.ru</a></li>
      </ul>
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
