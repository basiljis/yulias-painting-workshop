import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { CalendarDays, UserRound, Settings2, ArrowUpRight, Paintbrush } from "lucide-react";

import { CabinetShell } from "@/components/CabinetShell";
import { CookieSettingsForm } from "@/components/CookieConsent";
import { TelegramSignIn } from "@/components/TelegramSignIn";
import { formatGroupDate, formatGroupDates } from "@/lib/group-dates";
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
import { notifyRequestStatus } from "@/lib/request-emails.functions";
import { ListFilters } from "@/components/ListFilters";
import { matchesText } from "@/lib/list-filters";
import { canCancelRequest, requestStatusLabel, requestStatuses } from "@/lib/request-status";
import { visibleEmail } from "@/lib/telegram-auth";
import { getTelegramEnabled } from "@/lib/telegram-auth.functions";
import { workshopDurationLabel } from "@/lib/workshop-duration";
import { formatWorkshopPrice } from "@/lib/workshop-pricing";
import { paintingSizeLabel } from "@/lib/painting-size";
import { RequestDetailsForm } from "@/components/RequestDetailsForm";
import { canAddRequestDetails } from "@/lib/request-details";

export const Route = createFileRoute("/_authenticated/account")({
  staticData: { sitemap: false },
  // q и f — поиск и статус в списке «Мои мастер-классы».
  validateSearch: (search: Record<string, unknown>): { section?: string; q?: string; f?: string } => {
    const result: { section?: string; q?: string; f?: string } = {};
    for (const key of ["section", "q", "f"] as const) {
      const value = search[key];
      if (typeof value === "string" && value) result[key] = value.slice(0, 200);
    }
    return result;
  },
  head: () => ({
    meta: [
      { title: "Личный кабинет — Мастерская Юлии Просецкой" },
      { name: "description", content: "Ваши заявки и записи на мастер-классы, имя и контакт для связи." },
      { property: "og:title", content: "Личный кабинет — Мастерская Юлии Просецкой" },
      { property: "og:description", content: "Ваши заявки и записи на мастер-классы." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow, noarchive" },
    ],
  }),
  component: AccountPage,
});

function AccountPage() {
  const { user } = Route.useRouteContext();
  const { section } = Route.useSearch();
  const isAdmin = useIsAdmin(user.id);
  const active = section === "profile" || section === "settings" ? section : "requests";
  const sections = [
    { id: "requests", label: "Мои мастер-классы", icon: CalendarDays },
    { id: "profile", label: "Мой профиль", icon: UserRound },
    { id: "settings", label: "Настройки", icon: Settings2 },
  ];
  return (
    <CabinetShell kicker="Ваше творческое пространство" title="Личный кабинет" email={visibleEmail(user.email) || "Вход через Telegram"} isAdmin={isAdmin}>
      <div className="account-layout">
        <aside className="account-sidebar">
          <nav aria-label="Разделы личного кабинета" className="account-navigation">
            {sections.map(({ id, label, icon: Icon }) => (
              <Link key={id} to="/account" search={{ section: id }} resetScroll={false}
                className="account-navigation-link" data-selected={active === id ? "" : undefined}
                aria-current={active === id ? "page" : undefined}>
                <Icon aria-hidden="true" /><span>{label}</span>
              </Link>
            ))}
          </nav>
          <div className="account-sidebar-note">
            <Paintbrush aria-hidden="true" />
            <p>От замысла — к вашей картине.</p>
            <Link to="/" hash="request">Новый мастер-класс <ArrowUpRight aria-hidden="true" /></Link>
          </div>
        </aside>
        <div className="account-content" key={active}>
          {active === "requests" ? <MyRequests userId={user.id} /> : null}
          {active === "profile" ? <ProfileForm userId={user.id} /> : null}
          {active === "settings" ? <TelegramSettings userId={user.id} /> : null}
          {active === "settings" ? (
            <section aria-labelledby="account-cookies-title" className="mt-12">
              <p className="account-section-kicker">Ваши предпочтения</p>
              <h2 id="account-cookies-title" className="font-display text-3xl">Настройки cookies</h2>
              <p className="account-section-description">Управляйте использованием cookies на сайте. Выбор можно изменить в любое время.</p>
              <div className="account-panel"><CookieSettingsForm /></div>
            </section>
          ) : null}
        </div>
      </div>
    </CabinetShell>
  );
}

function TelegramSettings({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const loadEnabled = useServerFn(getTelegramEnabled);
  const enabled = useQuery({ queryKey: ["telegram-enabled"], queryFn: () => loadEnabled(), staleTime: 300_000 });
  const linked = useQuery({
    queryKey: ["telegram-account", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("telegram_accounts").select("username, first_name").eq("user_id", userId).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  if (!linked.data && !enabled.data?.enabled) return null;
  return (
    <section aria-labelledby="account-telegram-title">
      <p className="account-section-kicker">Уведомления</p>
      <h2 id="account-telegram-title" className="font-display text-3xl">Telegram</h2>
      <p className="account-section-description">
        Получайте в Telegram сообщения о заявке, подтверждении записи и оплате и входите в кабинет без пароля.
      </p>
      <div className="account-panel">
        {linked.data ? (
          <p role="status" className="text-sm">
            Telegram привязан{linked.data.username ? `: @${linked.data.username}` : linked.data.first_name ? `: ${linked.data.first_name}` : ""}. Уведомления приходят в чат с ботом.
          </p>
        ) : (
          <TelegramSignIn mode="link" label="Привязать Telegram"
            onDone={() => void queryClient.invalidateQueries({ queryKey: ["telegram-account", userId] })} />
        )}
      </div>
    </section>
  );
}

function paidTotal(payments: { amount_rub: number; status: string }[]) {
  return payments.filter((payment) => payment.status === "succeeded").reduce((sum, payment) => sum + payment.amount_rub, 0);
}

function paidLine(total: number | null, payments: { amount_rub: number; status: string }[]) {
  const paid = paidTotal(payments);
  if (!total) return formatWorkshopPrice(paid);
  if (paid >= total) return "Полностью";
  return `${formatWorkshopPrice(paid)} из ${formatWorkshopPrice(total)} · осталось ${formatWorkshopPrice(total - paid)}`;
}

function MyRequests({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const requests = useQuery({
    queryKey: ["my-requests", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("workshop_requests")
        .select("id, created_at, goal, participant_count, session_days, painting_size, booking_date, status, estimated_price_rub, group_session_id, purpose, idea, materials, reference_paths, interior_paths, details_submitted_at, group_sessions(session_date, second_session_date, theme), workshop_payments(amount_rub, status)")
        .eq("user_id", userId).order("created_at", { ascending: false }).order("id").limit(100);
      if (error) throw error;
      return data;
    },
  });
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  function setFilter(key: "q" | "f", value: string) {
    void navigate({ to: ".", replace: true, resetScroll: false, search: (prev) => {
      const next = { ...prev };
      if (value) next[key] = value; else delete next[key];
      return next;
    } });
  }
  const all = requests.data ?? [];
  const shown = all.filter((request) => (!filters.f || request.status === filters.f)
    && matchesText([request.goal, request.group_sessions?.theme, requestStatusLabel(request.status)], filters.q ?? ""));
  const sendStatusEmail = useServerFn(notifyRequestStatus);
  const cancel = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("workshop_requests").update({ status: "cancelled" }).eq("id", id);
      if (error) throw error;
      await sendStatusEmail({ data: { requestId: id } }).catch(() => undefined);
    },
    onSuccess: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: ["my-requests"] }),
      queryClient.invalidateQueries({ queryKey: ["group-sessions"] }),
      queryClient.invalidateQueries({ queryKey: ["workshop-dates"] }),
    ]),
  });

  return (
    <section aria-labelledby="my-requests-title">
      <p className="account-section-kicker">Ваш путь к картине</p>
      <h2 id="my-requests-title" className="font-display text-3xl">Заявки и записи</h2>
      <p className="account-section-description">Даты встреч, выбранные темы и статус каждой записи — всё в одном месте.</p>
      {requests.isPending ? <p role="status" className="mt-6 text-sm text-muted-foreground">Загружаем заявки…</p> : null}
      {requests.isError ? <p role="alert" className="mt-6 text-sm text-destructive">Не удалось загрузить заявки. Обновите страницу.</p> : null}
      {cancel.isError ? <p role="alert" className="mt-6 text-sm text-destructive">Не удалось отменить запись. Попробуйте ещё раз.</p> : null}
      {requests.data?.length === 0 ? (
        <div className="account-empty-state text-sm text-muted-foreground">
          <CalendarDays aria-hidden="true" />
          <h3 className="font-display text-2xl text-foreground">Ваша первая картина ещё впереди</h3>
          <p>Здесь появятся заявки, которые вы отправите после входа в кабинет.</p>
          <Button asChild className="mt-5"><Link to="/" hash="request">Записаться на мастер-класс</Link></Button>
        </div>
      ) : null}
      {all.length > 1 ? (
        <ListFilters label="Поиск по моим мастер-классам" placeholder="Название или тема" query={filters.q ?? ""} onQuery={(value) => setFilter("q", value)}
          select={{ label: "Фильтр по статусу", all: "Все статусы", value: filters.f ?? "", onChange: (value) => setFilter("f", value),
            options: requestStatuses.map((status) => ({ value: status, label: requestStatusLabel(status) })) }}
          shown={shown.length} total={all.length}
          onReset={() => void navigate({ to: ".", replace: true, resetScroll: false, search: { section: "requests" } })} />
      ) : null}
      {all.length > 0 && shown.length === 0 ? <p className="mt-6 text-sm">Под выбранные фильтры записей нет.</p> : null}
      <ul className="mt-6 grid gap-4">
        {shown.map((request) => (
          <li key={request.id} className="border border-border bg-card p-6" data-testid="my-request">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h3 className="font-display text-2xl">{request.group_sessions?.theme ?? request.goal}</h3>
              <Badge variant={request.status === "cancelled" ? "outline" : "secondary"}>{requestStatusLabel(request.status)}</Badge>
            </div>
            <dl className="mt-4 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
              <div><dt className="text-muted-foreground">Дата</dt><dd>{
                request.group_sessions ? formatGroupDates(request.group_sessions.session_date, request.group_sessions.second_session_date)
                  : request.booking_date ? formatGroupDate(request.booking_date) : "Согласуем с Юлией"}</dd></div>
              {request.session_days ? <div><dt className="text-muted-foreground">Длительность</dt><dd>{workshopDurationLabel(request.session_days)}</dd></div> : null}
              {request.painting_size ? <div><dt className="text-muted-foreground">Картина</dt><dd>{paintingSizeLabel(request.painting_size)}</dd></div> : null}
              <div><dt className="text-muted-foreground">Участников</dt><dd>{request.participant_count ?? 1}</dd></div>
              <div><dt className="text-muted-foreground">Стоимость</dt><dd>{
                request.estimated_price_rub ? formatWorkshopPrice(request.estimated_price_rub) : "Согласуем"}</dd></div>
              <div><dt className="text-muted-foreground">Оплачено</dt><dd data-testid="my-request-paid">{paidLine(request.estimated_price_rub, request.workshop_payments)}</dd></div>
              <div><dt className="text-muted-foreground">Отправлена</dt><dd>{new Date(request.created_at).toLocaleDateString("ru-RU")}</dd></div>
            </dl>
            {canAddRequestDetails(request) ? <RequestDetailsForm key={request.details_submitted_at ?? "new"} request={request} /> : null}
            {request.status === "new" && !request.group_session_id ? <p className="mt-4 text-sm text-muted-foreground">После подтверждения записи здесь можно будет рассказать о замысле и загрузить референсы или фото интерьера.</p> : null}
            {request.status !== "cancelled" && request.estimated_price_rub && paidTotal(request.workshop_payments) < request.estimated_price_rub ? (
              <Button asChild size="sm" className="mr-3 mt-5">
                <Link to="/pay/$requestId" params={{ requestId: request.id }}>Перейти к оплате</Link>
              </Button>
            ) : null}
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
      <p className="account-section-kicker">Давайте познакомимся</p>
      <h2 id="profile-title" className="font-display text-3xl">Мой профиль</h2>
      <p className="account-section-description">Укажите имя и удобный способ связи для обсуждения вашего мастер-класса.</p>
      <form className="account-panel grid gap-5" onSubmit={submit}>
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
