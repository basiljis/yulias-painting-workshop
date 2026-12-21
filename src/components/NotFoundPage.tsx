import { Link } from "@tanstack/react-router";

import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { siteName } from "@/lib/seo";

/** Заголовки страницы 404: в поиск не попадает, но ссылки с неё поисковик может пройти. */
export function notFoundHead() {
  const title = `Страница не найдена — ${siteName}`;
  const description = "Такой страницы нет. Перейдите на главную, к мастер-классам или в контакты.";
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { name: "robots", content: "noindex, follow" },
    ],
  };
}

export function NotFoundPage() {
  return (
    <div id="top" className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <main className="page-shell legal-page">
        <p className="section-kicker">Ошибка 404</p>
        <h1>Страница не найдена</h1>
        <div className="legal-content">
          <p>Возможно, адрес изменился или в ссылке опечатка. Вот куда можно перейти:</p>
          <ul>
            <li><Link to="/">Главная страница</Link></li>
            <li><Link to="/" hash="possibilities">Мастер-классы</Link></li>
            <li><Link to="/contacts">Контакты</Link></li>
          </ul>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
