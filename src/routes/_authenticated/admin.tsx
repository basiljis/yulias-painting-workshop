import { createFileRoute, redirect } from "@tanstack/react-router";

import { AdminDates, AdminGroups, AdminPrice, AdminRequests, AdminSocialLinks } from "@/components/AdminPanels";
import { AdminMessages } from "@/components/AdminMessages";
import { CabinetShell } from "@/components/CabinetShell";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/admin")({
  // Shows the page only to admins; the database rules enforce every read and change again.
  beforeLoad: async ({ context }) => {
    const { data, error } = await supabase.rpc("has_role", { _user_id: context.user.id, _role: "admin" });
    if (error || data !== true) throw redirect({ to: "/account" });
  },
  head: () => ({
    meta: [
      { title: "Администрирование — Мастерская Юлии Просецкой" },
      { name: "description", content: "Заявки, сообщения, группы, свободные даты и цены мастер-классов." },
      { property: "og:title", content: "Администрирование — Мастерская Юлии Просецкой" },
      { property: "og:description", content: "Управление мастер-классами." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const { user } = Route.useRouteContext();
  return (
    <CabinetShell kicker="Кабинет администратора" title="Управление мастерской" email={user.email} isAdmin>
      <Tabs defaultValue="requests">
        <TabsList className="h-auto flex-wrap justify-start">
          <TabsTrigger value="requests">Заявки</TabsTrigger>
          <TabsTrigger value="messages">Сообщения</TabsTrigger>
          <TabsTrigger value="groups">Группы</TabsTrigger>
          <TabsTrigger value="dates">Свободные даты</TabsTrigger>
          <TabsTrigger value="price">Цена</TabsTrigger>
          <TabsTrigger value="socials">Соцсети</TabsTrigger>
        </TabsList>
        <TabsContent value="requests" className="mt-8"><AdminRequests /></TabsContent>
        <TabsContent value="messages" className="mt-8"><AdminMessages /></TabsContent>
        <TabsContent value="groups" className="mt-8"><AdminGroups /></TabsContent>
        <TabsContent value="dates" className="mt-8"><AdminDates /></TabsContent>
        <TabsContent value="price" className="mt-8"><AdminPrice /></TabsContent>
        <TabsContent value="socials" className="mt-8"><AdminSocialLinks /></TabsContent>
      </Tabs>
    </CabinetShell>
  );
}
