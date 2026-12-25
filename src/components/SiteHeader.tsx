import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowUpRight, Menu, X } from "lucide-react";

import logo from "@/assets/prosetskaya-logo.png";

const navigation = [
  { label: "Главная", hash: "top" },
  { label: "О мастер-классе", hash: "workshop-details" },
  { label: "О художнице", hash: "artist" },
  { label: "Вопросы", hash: "questions" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [scrollTarget, setScrollTarget] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState("");
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const locationHash = useRouterState({ select: (state) => state.location.hash });
  const account = { to: "/auth" as const, label: "Войти" };
  const accountActive = pathname === account.to;

  useEffect(() => {
    if (open || pathname !== "/" || !scrollTarget || locationHash !== scrollTarget) return;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(scrollTarget)?.scrollIntoView({ behavior: "smooth", block: "start" });
      setScrollTarget(null);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open, pathname, locationHash, scrollTarget]);

  useEffect(() => {
    if (open) return;
    let frame = 0;
    const hash = window.location.hash.replace(/^#/, "");
    let pendingHash = navigation.some((item) => item.hash === hash) ? hash : "";
    const update = () => {
      frame = 0;
      const marker = Math.min(window.innerHeight * 0.32, 320);
      let current = "";
      for (const item of navigation) {
        const section = document.getElementById(item.hash);
        if (section && section.getBoundingClientRect().top <= marker) current = item.hash;
      }
      if (pendingHash) {
        const target = document.getElementById(pendingHash);
        if (target && target.getBoundingClientRect().top > marker) current = pendingHash;
        else pendingHash = "";
      }
      setActiveSection(current);
    };
    const scheduleUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    return () => {
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [open]);

  return (
    <header className="site-header" data-active-section={activeSection}>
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
            <Link key={item.hash} to="/" hash={item.hash}
              className={activeSection === item.hash ? "nav-link nav-link-active" : "nav-link"}
              aria-current={activeSection === item.hash ? "location" : undefined}>
              {item.label}
            </Link>
          ))}
          <Link to="/contacts" className={pathname === "/contacts" ? "nav-link nav-link-active" : "nav-link"}>Контакты</Link>
          <Link to={account.to} className="primary-action header-signin"
            aria-current={accountActive ? "page" : undefined}>{account.label}</Link>
        </nav>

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
            <Link key={item.hash} to="/" hash={item.hash} onClick={() => { setScrollTarget(item.hash); setOpen(false); }}
              className={activeSection === item.hash ? "nav-link-active" : undefined}
              aria-current={activeSection === item.hash ? "location" : undefined}>
              <span>0{index + 1}</span>
              {item.label}
            </Link>
          ))}
          <Link to="/contacts" onClick={() => setOpen(false)} className={pathname === "/contacts" ? "nav-link-active" : undefined}>
            <span>0{navigation.length + 1}</span>Контакты
          </Link>
          <Link to={account.to} onClick={() => setOpen(false)} className="primary-action header-signin"
            aria-current={accountActive ? "page" : undefined}>
            {account.label}
          </Link>
          <Link to="/" hash="request" onClick={() => { setScrollTarget("request"); setOpen(false); }} className="primary-action header-signin" data-track="cta_click" data-track-place="header">
            Оставить заявку
            <ArrowUpRight aria-hidden="true" />
          </Link>
        </nav>
      ) : null}
    </header>
  );
}
