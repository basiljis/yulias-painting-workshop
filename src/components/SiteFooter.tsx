import { Link, useLoaderData } from "@tanstack/react-router";
import { Instagram, MessageCircle, Send } from "lucide-react";

import logo from "@/assets/prosetskaya-logo.png";

const socialNetworks = [
  { key: "telegram", label: "Telegram", icon: Send },
  { key: "instagram", label: "Instagram", icon: Instagram },
  { key: "whatsapp", label: "WhatsApp", icon: MessageCircle },
] as const;

export function SiteFooter() {
  const { socialLinks } = useLoaderData({ from: "__root__" });
  return (
    <footer className="site-footer">
      <div className="page-shell footer-grid">
        <div>
          <img src={logo} alt="" className="brand-logo" loading="lazy" />
          <div className="footer-brand-copy">
            <p>Мастерская Юлии Просецкой</p>
            <nav className="footer-socials" aria-label="Социальные сети">
              {socialNetworks.map(({ key, label, icon: Icon }) => {
                const href = socialLinks[key];
                if (!href) return null;
                return <a key={key} href={href} target="_blank" rel="noreferrer" aria-label={label} title={label}><Icon aria-hidden="true" /></a>;
              })}
            </nav>
          </div>
        </div>
        <p>Мастер-классы с профессиональным художником.<br />Ваша идея. Ваши руки. Ваша картина.</p>
        <nav aria-label="Навигация в подвале">
          <Link to="/" hash="workshop-details">О мастер-классе</Link>
          <Link to="/" hash="request">Оставить заявку</Link>
          <Link to="/" hash="artist">О художнице</Link>
          <Link to="/contacts">Контакты и реквизиты</Link>
        </nav>
        <nav aria-label="Правила и документы">
          <Link to="/rules">Правила посещения</Link>
          <Link to="/payment">Оплата и возврат</Link>
          <Link to="/privacy">Политика конфиденциальности</Link>
          <Link to="/consent">Согласие на обработку данных</Link>
          <Link to="/terms">Пользовательское соглашение</Link>
          <Link to="/cookies">Настройки cookies</Link>
        </nav>
      </div>
      <div className="page-shell footer-bottom">
        <span>© 2026 Юлия Просецкая</span>
        <span>Живопись · Воображение · Цвет</span>
      </div>
    </footer>
  );
}
