import { createFileRoute } from "@tanstack/react-router";

import { LegalPage, legalHead } from "@/components/LegalPage";

export const Route = createFileRoute("/contacts")({
  head: () => legalHead("Контакты и реквизиты", "Как связаться с Юлией Просецкой и реквизиты для оплаты мастер-класса."),
  component: ContactsPage,
});

function ContactsPage() {
  return (
    <LegalPage kicker="Мастерская" title="Контакты и реквизиты">
      <h2>Контакты</h2>
      <ul>
        <li>Telegram: <a href="https://t.me/Pro_yuliaaa" target="_blank" rel="noreferrer">@Pro_yuliaaa</a></li>
        <li>WhatsApp: <a href="https://wa.me/79091565640" target="_blank" rel="noreferrer">+7 909 156-56-40</a></li>
        <li>Почта: <a href="mailto:prosetskaya.juliya@gmail.com">prosetskaya.juliya@gmail.com</a></li>
        <li>Галерея художника: <a href="https://prosetskaya.ru/" target="_blank" rel="noreferrer">prosetskaya.ru</a></li>
      </ul>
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
