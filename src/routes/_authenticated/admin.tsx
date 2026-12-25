import { Link, createFileRoute, redirect } from "@tanstack/react-router";
import { ChartNoAxesColumn, Inbox, MessageSquare, Palette, Settings, UserCog, type LucideIcon } from "lucide-react";

import { AdminDates, AdminDirections, AdminGroups, AdminPrice, AdminScheduleSettings, AdminSnowSettings, AdminSocialLinks } from "@/components/AdminPanels";
import { AdminRequests } from "@/components/AdminRequests";
import { AdminTelegram } from "@/components/AdminTelegram";
import { AdminMessages } from "@/components/AdminMessages";
import { CabinetShell } from "@/components/CabinetShell";
import { AdminPayments } from "@/components/AdminPayments";
import { AdminIncome } from "@/components/AdminIncome";
import { AdminStats } from "@/components/AdminStats";
import { AdminUsers } from "@/components/AdminUsers";
import { AdminTypes } from "@/components/AdminTypes";
import { supabase } from "@/integrations/supabase/client";
import { visibleEmail } from "@/lib/telegram-auth";

export const Route = createFileRoute("/_authenticated/admin")({
  staticData: { sitemap: false },
  // tab — подраздел внутри раздела; rq, rs, rg, rp — поиск и фильтры раздела «Заявки» (текст, статус, мастер-класс, оплата);
  // q и f — поиск и фильтр открытого списка в остальных разделах, при переходе в другой раздел они сбрасываются.
  validateSearch: (search: Record<string, unknown>): { section?: string; tab?: string; rq?: string; rs?: string; rg?: string; rp?: string; q?: string; f?: string } => {
    const result: { section?: string; tab?: string; rq?: string; rs?: string; rg?: string; rp?: string; q?: string; f?: string } = {};
    for (const key of ["section", "tab", "rq", "rs", "rg", "rp", "q", "f"] as const) {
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
      { name: "description", content: "Заявки, сообщения, пользователи, статистика посещений, оплаты, мастер-классы, группы, даты и настройки." },
      { property: "og:title", content: "Администрирование — Мастерская Юлии Просецкой" },
      { property: "og:description", content: "Управление мастер-классами." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow, noarchive" },
    ],
  }),
  component: AdminPage,
});

type Tab = { id: string; label: string };
type Section = { id: string; label: string; icon: LucideIcon; tabs?: Tab[] };

const sections: Section[] = [
  { id: "requests", label: "Заявки", icon: Inbox },
  { id: "messages", label: "Сообщения", icon: MessageSquare },
  { id: "users", label: "Пользователи", icon: UserCog },
  { id: "stats", label: "Статистика", icon: ChartNoAxesColumn, tabs: [
    { id: "visits", label: "Посещения" },
    { id: "income", label: "Оплаты и доходы" },
  ] },
  { id: "workshops", label: "Мастер-классы", icon: Palette, tabs: [
    { id: "types", label: "Карточки" },
    { id: "groups", label: "Группы" },
    { id: "dates", label: "Свободные даты" },
    { id: "price", label: "Цена" },
  ] },
  { id: "settings", label: "Настройки", icon: Settings, tabs: [
    { id: "payments", label: "Оплата" },
    { id: "telegram", label: "Telegram" },
    { id: "contacts", label: "Контакты и проход" },
    { id: "socials", label: "Соцсети" },
    { id: "decor", label: "Оформление" },
  ] },
];

// Прежние адреса разделов (закладки и старые уведомления) ведут в новые подразделы.
const legacySections: Record<string, [string, string]> = {
  types: ["workshops", "types"], groups: ["workshops", "groups"], dates: ["workshops", "dates"], price: ["workshops", "price"],
  payments: ["settings", "payments"], telegram: ["settings", "telegram"], contacts: ["settings", "contacts"],
  socials: ["settings", "socials"], decor: ["settings", "decor"],
};

function AdminPage() {
  const { user } = Route.useRouteContext();
  const search = Route.useSearch();
  const legacy = search.section ? legacySections[search.section] : undefined;
  const section = sections.find((item) => item.id === (legacy?.[0] ?? search.section)) ?? sections[0];
  const active = section?.id ?? "requests";
  const tabs = section?.tabs ?? [];
  const tab = tabs.find((item) => item.id === (legacy?.[1] ?? search.tab))?.id ?? tabs[0]?.id ?? "";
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
        <div className="account-content" key={`${active}-${tab}`}>
          {tabs.length ? (
            <nav aria-label={`Подразделы: ${section?.label ?? ""}`} className="admin-subnav">
              {tabs.map((item) => (
                <Link key={item.id} to="/admin" search={{ section: active, tab: item.id }} resetScroll={false}
                  className="admin-subnav-link" aria-current={tab === item.id ? "page" : undefined}>{item.label}</Link>
              ))}
            </nav>
          ) : null}
          {active === "requests" ? <AdminRequests /> : null}
          {active === "messages" ? <AdminMessages /> : null}
          {active === "users" ? <AdminUsers currentUserId={user.id} /> : null}
          {tab === "visits" ? <AdminStats /> : null}
          {tab === "income" ? <AdminIncome /> : null}
          {tab === "types" ? <AdminTypes /> : null}
          {tab === "groups" ? <><AdminGroups /><AdminScheduleSettings /></> : null}
          {tab === "dates" ? <AdminDates /> : null}
          {tab === "price" ? <AdminPrice /> : null}
          {tab === "payments" ? <AdminPayments /> : null}
          {tab === "telegram" ? <AdminTelegram /> : null}
          {tab === "contacts" ? <AdminDirections /> : null}
          {tab === "socials" ? <AdminSocialLinks /> : null}
          {tab === "decor" ? <><AdminScheduleSettings /><AdminSnowSettings /></> : null}
        </div>
      </div>
    </CabinetShell>
  );
}
