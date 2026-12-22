import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";

import logo from "@/assets/prosetskaya-logo.png";
import { NotificationBell } from "@/components/NotificationBell";
import { SiteFooter } from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export function CabinetShell({ kicker, title, email, isAdmin, children }: {
  kicker: string;
  title: string;
  email: string;
  isAdmin: boolean;
  children: ReactNode;
}) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <div className="page-shell flex flex-wrap items-center justify-between gap-4 py-5">
          <Link to="/" className="brand-lockup" aria-label="Мастерская Юлии Просецкой — на главную">
            <img src={logo} alt="" className="brand-logo" />
            <span className="brand-copy">
              <strong>Юлия Просецкая</strong>
              <span>Творческая мастерская</span>
            </span>
          </Link>
          <nav className="flex flex-wrap items-center gap-6" aria-label="Кабинет">
            <Link to="/" className="nav-link">На сайт</Link>
            <Link to="/account" className="nav-link">Мой кабинет</Link>
            {isAdmin ? <Link to="/admin" className="nav-link">Администрирование</Link> : null}
            <NotificationBell />
            <Button variant="outline" size="sm" onClick={() => void signOut()}>Выйти</Button>
          </nav>
        </div>
      </header>
      <main className="page-shell py-12">
        <p className="section-kicker">{kicker}</p>
        <h1 className="mt-3 font-display text-4xl md:text-5xl">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{email}</p>
        <div className="mt-10">{children}</div>
      </main>
      <SiteFooter />
    </div>
  );
}
