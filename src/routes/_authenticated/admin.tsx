import { Link, createFileRoute, redirect } from "@tanstack/react-router";
import { Banknote, CalendarDays, CreditCard, ChartNoAxesColumn, Inbox, MessageSquare, MapPin, Palette, Share2, Send, Snowflake, UserCog, Users } from "lucide-react";

import { AdminDates, AdminDirections, AdminGroups, AdminPrice, AdminScheduleSettings, AdminSnowSettings, AdminSocialLinks } from "@/components/AdminPanels";
import { AdminRequests } from "@/components/AdminRequests";
import { AdminTelegram } from "@/components/AdminTelegram";
import { AdminMessages } from "@/components/AdminMessages";
import { CabinetShell } from "@/components/CabinetShell";
import { AdminPayments } from "@/components/AdminPayments";
import { AdminStats } from "@/components/AdminStats";
import { AdminUsers } from "@/components/AdminUsers";
import { AdminTypes } from "@/components/AdminTypes";
import { supabase } from "@/integrations/supabase/client";
import { visibleEmail } from "@/lib/telegram-auth";

export const Route = createFileRoute("/_authenticated/admin")({
  staticData: { sitemap: false },
  // rq, rs, rg, rp — поиск и фильтры раздела «Заявки» (текст, статус, мастер-класс, оплата).
  validateSearch: (search: Record<string, unknown>): { section?: string; rq?: string; rs?: string; rg?: string; rp?: string } => {
    const result: { section?: string; rq?: string; rs?: string; rg?: string; rp?: string } = {};
    for (const key of ["section", "rq", "rs", "rg", "rp"] as const) {
      const value = search[key];
      if (typeof value === "string" && value) result[key] = value.slice(0, 200);
    }
    return result;
  },
  // Shows the page only to admins; the database rules enforce every read and change again.
  beforeLoad: async ({ context }) => {
    const { data, error } = await supabase.rpc("has_role", { _user_id: context.user.id, _role: "admin" });
    if (error || data !== true) throw redirect({ to: "/account" });
  },
  head: () => ({
    meta: [
      { title: "Администрирование — Мастерская Юлии Просецкой" },
      { name: "description", content: "Заявки, сообщения, пользователи, статистика посещений, типы мастер-классов, группы, даты и цены." },
      { property: "og:title", content: "Администрирование — Мастерская Юлии Просецкой" },
      { property: "og:description", content: "Управление мастер-классами." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow, noarchive" },
    ],
  }),
  component: AdminPage,
});

const sections = [
  { id: "requests", label: "Заявки", icon: Inbox },
  { id: "messages", label: "Сообщения", icon: MessageSquare },
  { id: "telegram", label: "Telegram", icon: Send },
  { id: "users", label: "Пользователи", icon: UserCog },
  { id: "stats", label: "Статистика", icon: ChartNoAxesColumn },
  { id: "types", label: "Мастер-классы", icon: Palette },
  { id: "groups", label: "Группы", icon: Users },
  { id: "dates", label: "Свободные даты", icon: CalendarDays },
  { id: "price", label: "Цена", icon: Banknote },
  { id: "payments", label: "Оплата", icon: CreditCard },
  { id: "contacts", label: "Контакты и проход", icon: MapPin },
  { id: "socials", label: "Соцсети", icon: Share2 },
  { id: "decor", label: "Оформление", icon: Snowflake },
];

function AdminPage() {
  const { user } = Route.useRouteContext();
  const { section } = Route.useSearch();
  const active = sections.some((item) => item.id === section) ? section : "requests";
  return (
    <CabinetShell kicker="Кабинет администратора" title="Управление мастерской" email={visibleEmail(user.email) || "Вход через Telegram"} isAdmin>
      <div className="account-layout">
        <aside className="account-sidebar">
          <nav aria-label="Разделы администрирования" className="account-navigation admin-navigation">
            {sections.map(({ id, label, icon: Icon }) => (
              <Link key={id} to="/admin" search={{ section: id }} resetScroll={false}
                className="account-navigation-link" data-selected={active === id ? "" : undefined}
                aria-current={active === id ? "page" : undefined}>
                <Icon aria-hidden="true" /><span>{label}</span>
              </Link>
            ))}
          </nav>
        </aside>
        <div className="account-content" key={active}>
          {active === "requests" ? <AdminRequests /> : null}
          {active === "messages" ? <AdminMessages /> : null}
          {active === "telegram" ? <AdminTelegram /> : null}
          {active === "users" ? <AdminUsers currentUserId={user.id} /> : null}
          {active === "stats" ? <AdminStats /> : null}
          {active === "types" ? <AdminTypes /> : null}
          {active === "groups" ? <><AdminScheduleSettings /><AdminGroups /></> : null}
          {active === "dates" ? <AdminDates /> : null}
          {active === "price" ? <AdminPrice /> : null}
          {active === "payments" ? <AdminPayments /> : null}
          {active === "contacts" ? <AdminDirections /> : null}
          {active === "socials" ? <AdminSocialLinks /> : null}
          {active === "decor" ? <AdminSnowSettings /> : null}
        </div>
      </div>
    </CabinetShell>
  );
}
