import { Link, createFileRoute } from "@tanstack/react-router";

import { CookieSettingsForm } from "@/components/CookieConsent";
import { LegalPage, legalHead } from "@/components/LegalPage";

export const Route = createFileRoute("/cookies")({
  staticData: { sitemap: false },
  head: () => legalHead("Настройки cookies", "Выберите, какую аналитику разрешить на сайте мастерской Юлии Просецкой.", "/cookies"),
  component: CookiesPage,
});

function CookiesPage() {
  return (
    <LegalPage kicker="Документы" title="Настройки cookies">
      <p>
        Здесь можно в любой момент изменить свой выбор. Что именно записывается и как долго хранится, описано
        в <Link to="/privacy">политике конфиденциальности</Link>.
      </p>
      <div className="legal-card"><CookieSettingsForm /></div>
      <p>Выбор хранится в вашем браузере 6 месяцев после отказа и 12 месяцев после согласия, затем мы спросим снова.</p>
    </LegalPage>
  );
}
