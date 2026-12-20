import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { CabinetShell } from "@/components/CabinetShell";
import { CookieSettingsForm } from "@/components/CookieConsent";
import { formatGroupDate } from "@/components/GroupSessionPicker";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useIsAdmin } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { canCancelRequest, requestStatusLabel } from "@/lib/request-status";
import { formatWorkshopPrice } from "@/lib/workshop-pricing";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({
    meta: [
      { title: "Личный кабинет — Мастерская Юлии Просецкой" },
      { name: "description", content: "Ваши заявки и записи на мастер-классы, имя и контакт для связи." },
      { property: "og:title", content: "Личный кабинет — Мастерская Юлии Просецкой" },
      { property: "og:description", content: "Ваши заявки и записи на мастер-классы." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AccountPage,
});

function AccountPage() {
  const { user } = Route.useRouteContext();
  const isAdmin = useIsAdmin(user.id);
  return (
    <CabinetShell kicker="Личный кабинет" title="Мои мастер-классы" email={user.email} isAdmin={isAdmin}>
      <div className="grid gap-14 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <MyRequests userId={user.id} />
        <ProfileForm userId={user.id} />
      </div>
      <section aria-labelledby="account-cookies-title" className="mt-14 max-w-2xl">
        <h2 id="account-cookies-title" className="font-display text-3xl">Настройки cookies</h2>
        <div className="mt-6 border border-border bg-card p-6"><CookieSettingsForm /></div>
      </section>
    </CabinetShell>
  );
}

function MyRequests({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const requests = useQuery({
    queryKey: ["my-requests", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("workshop_requests")
        .select("id, created_at, goal, participant_count, booking_date, status, estimated_price_rub, group_sessions(session_date, theme)")
        .eq("user_id", userId).order("created_at", { ascending: false }).order("id").limit(100);
      if (error) throw error;
      return data;
    },
  });
  const cancel = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("workshop_requests").update({ status: "cancelled" }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: ["my-requests"] }),
      queryClient.invalidateQueries({ queryKey: ["group-sessions"] }),
      queryClient.invalidateQueries({ queryKey: ["workshop-dates"] }),
    ]),
  });

  return (
    <section aria-labelledby="my-requests-title">
      <h2 id="my-requests-title" className="font-display text-3xl">Заявки и записи</h2>
      {requests.isPending ? <p role="status" className="mt-6 text-sm text-muted-foreground">Загружаем заявки…</p> : null}
      {requests.isError ? <p role="alert" className="mt-6 text-sm text-destructive">Не удалось загрузить заявки. Обновите страницу.</p> : null}
      {cancel.isError ? <p role="alert" className="mt-6 text-sm text-destructive">Не удалось отменить запись. Попробуйте ещё раз.</p> : null}
      {requests.data?.length === 0 ? (
        <div className="mt-6 border border-border bg-card p-6 text-sm text-muted-foreground">
          <p>Здесь появятся заявки, которые вы отправите после входа в кабинет.</p>
          <Button asChild className="mt-5"><Link to="/" hash="request">Записаться на мастер-класс</Link></Button>
        </div>
      ) : null}
      <ul className="mt-6 grid gap-4">
        {requests.data?.map((request) => (
          <li key={request.id} className="border border-border bg-card p-6" data-testid="my-request">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h3 className="font-display text-2xl">{request.group_sessions?.theme ?? request.goal}</h3>
              <Badge variant={request.status === "cancelled" ? "outline" : "secondary"}>{requestStatusLabel(request.status)}</Badge>
            </div>
            <dl className="mt-4 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
              <div><dt className="text-muted-foreground">Дата</dt><dd>{
                request.group_sessions ? formatGroupDate(request.group_sessions.session_date)
                  : request.booking_date ? formatGroupDate(request.booking_date) : "Согласуем с Юлией"}</dd></div>
              <div><dt className="text-muted-foreground">Участников</dt><dd>{request.participant_count ?? 1}</dd></div>
              <div><dt className="text-muted-foreground">Предварительная стоимость</dt><dd>{
                request.estimated_price_rub ? `от ${formatWorkshopPrice(request.estimated_price_rub)}` : "Согласуем"}</dd></div>
              <div><dt className="text-muted-foreground">Отправлена</dt><dd>{new Date(request.created_at).toLocaleDateString("ru-RU")}</dd></div>
            </dl>
            {canCancelRequest(request.status) ? (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline" size="sm" className="mt-5">Отменить запись</Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Отменить запись?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Место или дата сразу освободятся для других. Вернуть отменённую запись нельзя — нужно будет отправить новую заявку.
                      По правилам посещения внесённая предоплата при отмене не возвращается.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Оставить</AlertDialogCancel>
                    <AlertDialogAction onClick={() => cancel.mutate(request.id)}>Да, отменить</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

function ProfileForm({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const profile = useQuery({
    queryKey: ["profile", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("full_name, contact").eq("id", userId).maybeSingle();
      if (error) throw error;
      return data ?? { full_name: "", contact: "" };
    },
  });
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  useEffect(() => {
    if (profile.data) {
      setName(profile.data.full_name);
      setContact(profile.data.contact);
    }
  }, [profile.data]);
  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("profiles")
        .update({ full_name: name.trim(), contact: contact.trim(), updated_at: new Date().toISOString() }).eq("id", userId);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["profile", userId] }),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <section aria-labelledby="profile-title">
      <h2 id="profile-title" className="font-display text-3xl">Имя и контакт</h2>
      <form className="mt-6 grid gap-5 border border-border bg-card p-6" onSubmit={submit}>
        <div className="grid gap-2">
          <Label htmlFor="profile-name">Имя</Label>
          <Input id="profile-name" value={name} maxLength={120} onChange={(event) => setName(event.target.value)} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="profile-contact">Телефон, Telegram или почта для связи</Label>
          <Input id="profile-contact" value={contact} maxLength={160} onChange={(event) => setContact(event.target.value)} />
        </div>
        {save.isError ? <p role="alert" className="text-sm text-destructive">Не удалось сохранить. Попробуйте ещё раз.</p> : null}
        {save.isSuccess ? <p role="status" className="text-sm">Сохранено.</p> : null}
        <Button type="submit" disabled={save.isPending || profile.isPending}>{save.isPending ? "Сохраняем…" : "Сохранить"}</Button>
      </form>
    </section>
  );
}
