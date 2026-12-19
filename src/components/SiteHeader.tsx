import { useState } from "react";
import { ArrowUpRight, Menu, X } from "lucide-react";

const navigation = [
  { label: "О мастер-классе", href: "#workshop-details" },
  { label: "Ваша картина", href: "#request" },
  { label: "О художнице", href: "#artist" },
  { label: "Вопросы", href: "#questions" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="site-header">
      <div className="page-shell flex min-h-24 items-center justify-between gap-8">
        <a href="#top" className="brand-lockup" aria-label="Мастерская Юлии Просецкой — наверх">
          <span className="brand-monogram">ЮП</span>
          <span className="brand-copy">
            <strong>Юлия Просецкая</strong>
            <span>Творческая мастерская</span>
          </span>
        </a>

        <nav className="hidden items-center gap-8 lg:flex" aria-label="Основная навигация">
          {navigation.map((item) => (
            <a key={item.href} href={item.href} className="nav-link">
              {item.label}
            </a>
          ))}
        </nav>

        <a href="#request" className="header-cta hidden sm:inline-flex">
          Оставить заявку
          <ArrowUpRight aria-hidden="true" />
        </a>

        <button
          type="button"
          className="menu-button lg:hidden"
          aria-label={open ? "Закрыть меню" : "Открыть меню"}
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
      </div>

      {open ? (
        <nav className="mobile-nav page-shell lg:hidden" aria-label="Мобильная навигация">
          {navigation.map((item, index) => (
            <a key={item.href} href={item.href} onClick={() => setOpen(false)}>
              <span>0{index + 1}</span>
              {item.label}
            </a>
          ))}
          <a href="#request" onClick={() => setOpen(false)} className="primary-action">
            Оставить заявку
            <ArrowUpRight aria-hidden="true" />
          </a>
        </nav>
      ) : null}
    </header>
  );
}
