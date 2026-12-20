import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Menu, X } from "lucide-react";

import logo from "@/assets/prosetskaya-logo.png";
import { useAuthUser } from "@/hooks/use-auth";

const navigation = [
  { label: "О мастер-классе", hash: "workshop-details" },
  { label: "Ваша картина", hash: "request" },
  { label: "О художнице", hash: "artist" },
  { label: "Вопросы", hash: "questions" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const user = useAuthUser();
  const account = user ? { to: "/account" as const, label: "Кабинет" } : { to: "/auth" as const, label: "Войти" };

  return (
    <header className="site-header">
      <div className="page-shell flex min-h-24 items-center justify-between gap-8">
        <Link to="/" hash="top" className="brand-lockup" aria-label="Мастерская Юлии Просецкой — на главную">
          <img src={logo} alt="" className="brand-logo" />
          <span className="brand-copy">
            <strong>Юлия Просецкая</strong>
            <span>Творческая мастерская</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-8 lg:flex" aria-label="Основная навигация">
          {navigation.map((item) => (
            <Link key={item.hash} to="/" hash={item.hash} className="nav-link">
              {item.label}
            </Link>
          ))}
          <Link to={account.to} className="nav-link">{account.label}</Link>
        </nav>

        <Link to="/" hash="request" className="header-cta hidden sm:inline-flex">
          Оставить заявку
          <ArrowUpRight aria-hidden="true" />
        </Link>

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
            <Link key={item.hash} to="/" hash={item.hash} onClick={() => setOpen(false)}>
              <span>0{index + 1}</span>
              {item.label}
            </Link>
          ))}
          <Link to={account.to} onClick={() => setOpen(false)}>
            <span>05</span>
            {account.label}
          </Link>
          <Link to="/" hash="request" onClick={() => setOpen(false)} className="primary-action">
            Оставить заявку
            <ArrowUpRight aria-hidden="true" />
          </Link>
        </nav>
      ) : null}
    </header>
  );
}
