import { useEffect, useState } from "react";
import { Link, useLoaderData, useRouterState } from "@tanstack/react-router";
import { ArrowUpRight, Instagram, MapPin, Menu, MessageCircle, Send } from "lucide-react";

import logo from "@/assets/prosetskaya-logo.png";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { studioAddress } from "@/lib/seo";

const socialNetworks = [
  { key: "telegram", label: "Telegram", icon: Send },
  { key: "instagram", label: "Instagram", icon: Instagram },
  { key: "whatsapp", label: "WhatsApp", icon: MessageCircle },
] as const;

const navigation = [
  { label: "Главная", hash: "top" },
  { label: "О мастер-классе", hash: "workshop-details" },
  { label: "О художнице", hash: "artist" },
  { label: "Вопросы", hash: "questions" },
];

export function SiteHeader() {
  const { socialLinks } = useLoaderData({ from: "__root__" });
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
      <div className="header-contact-strip">
        <div className="page-shell header-contact-inner">
          <Link to="/contacts" className="header-address"><MapPin aria-hidden="true" /><span>{studioAddress.addressLocality}, {studioAddress.streetAddress}</span></Link>

        </div>
      </div>
      <div className="page-shell header-main">
        <Link to="/" hash="top" className="brand-lockup" aria-label="Мастерская Юлии Просецкой — на главную">
          <img src={logo} alt="" className="brand-logo" />
          <span className="brand-copy">
            <strong>Юлия Просецкая</strong>
            <span>Творческая мастерская</span>
          </span>
        </Link>

        <nav className="desktop-nav" aria-label="Основная навигация">
          {navigation.map((item) => (
            <Link key={item.hash} to="/" hash={item.hash}
              className={activeSection === item.hash ? "nav-link nav-link-active" : "nav-link"}
              aria-current={activeSection === item.hash ? "location" : undefined}>
              {item.label}
            </Link>
          ))}
          <Link to="/groups" className={pathname === "/groups" ? "nav-link nav-link-active" : "nav-link"}>Афиша</Link>
          <Link to="/contacts" className={pathname === "/contacts" ? "nav-link nav-link-active" : "nav-link"}>Контакты</Link>
          <Link to={account.to} className="primary-action header-signin"
            aria-current={accountActive ? "page" : undefined}>{account.label}</Link>
          <HeaderSocials links={socialLinks} label="Социальные сети в шапке" />
        </nav>

        <div className="compact-header-actions">
          <Link to="/auth" className="primary-action header-signin">Войти</Link>
          <HeaderSocials links={socialLinks} label="Социальные сети в шапке" />
        <button
          type="button"
          className="menu-button"
          aria-label={open ? "Закрыть меню" : "Открыть меню"}
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          <Menu aria-hidden="true" />
        </button>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="mobile-menu-dialog">
          <DialogTitle className="sr-only">Меню мастерской</DialogTitle>
          <DialogDescription className="sr-only">Главная, афиша, мастер-классы и контакты Юлии Просецкой.</DialogDescription>
          <div className="mobile-menu-brand"><img src={logo} alt="" /><strong>Юлия Просецкая</strong><span>Творческая мастерская</span></div>
          <nav className="mobile-nav page-shell" aria-label="Мобильная навигация">
          {navigation.map((item, index) => (
            <Link key={item.hash} to="/" hash={item.hash} onClick={() => { setScrollTarget(item.hash); setOpen(false); }}
              className={activeSection === item.hash ? "nav-link-active" : undefined}
              aria-current={activeSection === item.hash ? "location" : undefined}>
              <span>0{index + 1}</span>
              {item.label}
            </Link>
          ))}
          <Link to="/groups" onClick={() => setOpen(false)}><span>05</span>Афиша мастер-классов</Link>
          <Link to="/contacts" onClick={() => setOpen(false)} className={pathname === "/contacts" ? "nav-link-active" : undefined}>
            <span>06</span>Контакты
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
          <div className="mobile-menu-contact page-shell">
            <p>{studioAddress.addressLocality}, {studioAddress.streetAddress}</p>
            <HeaderSocials links={socialLinks} label="Социальные сети в меню" />
          </div>
        </DialogContent>
      </Dialog>
    </header>
  );
}

function HeaderSocials({ links, label }: { links: { telegram: string; instagram: string; whatsapp: string }; label: string }) {
  if (!socialNetworks.some(({ key }) => links[key])) return null;
  return <nav className="header-socials" aria-label={label}>
    {socialNetworks.map(({ key, label: name, icon: Icon }) => links[key]
      ? <a key={key} href={links[key]} target="_blank" rel="noreferrer" aria-label={name} title={name}><Icon aria-hidden="true" /></a> : null)}
  </nav>;
}
