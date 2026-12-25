import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getRouteApi } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  CalendarDays, CheckCircle2, ChevronDown, CircleDashed, CircleDollarSign, Clock, Flag, Gift, Home, Palette,
  Paperclip, Search, Sparkles, UserRound, Users, Wallet, XCircle, type LucideIcon,
} from "lucide-react";

import { AdminRequestPayments, paymentSettingsQuery } from "@/components/AdminRequestPayments";
import { formatGroupDate, formatGroupDates } from "@/lib/group-dates";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { matchesRequestFilters, paymentFilterStates, requestKind, requestPaymentPlan } from "@/lib/admin-requests";
import { paymentStateLabel, type PaymentPlan } from "@/lib/payment-plan";
import { notifyRequestStatus } from "@/lib/request-emails.functions";
import { requestStatusLabel, requestStatuses } from "@/lib/request-status";
import { workshopDurationLabel } from "@/lib/workshop-duration";
import { formatWorkshopPrice } from "@/lib/workshop-pricing";
import { paintingSizeLabel } from "@/lib/painting-size";

const route = getRouteApi("/_authenticated/admin");
const ALL = "all";

const kindIcons: Record<ReturnType<typeof requestKind>, { icon: LucideIcon; label: string }> = {
  group: { icon: Users, label: "Группа" },
  gift: { icon: Gift, label: "Подарок" },
  interior: { icon: Home, label: "Картина в интерьер" },
  personal: { icon: Palette, label: "Персональный мастер-класс" },
};

const statusIcons: Record<string, LucideIcon> = { new: Sparkles, confirmed: CheckCircle2, done: Flag, cancelled: XCircle };

const paymentIcons: Record<PaymentPlan["state"], LucideIcon> = {
  unpaid: CircleDashed, prepaid: Wallet, paid: CircleDollarSign, cancelled: XCircle, no_price: Clock,
};

function Chip({ icon: Icon, tone, children }: { icon: LucideIcon; tone: string; children: string }) {
  return <span className="request-chip" data-tone={tone}><Icon aria-hidden="true" />{children}</span>;
}

export function AdminRequests() {
  const queryClient = useQueryClient();
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const filters = { search: search.rq ?? "", status: search.rs ?? "", goal: search.rg ?? "", payment: search.rp ?? "" };
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [files, setFiles] = useState<Record<string, string[]>>({});
  const [problem, setProblem] = useState("");
  const settings = useQuery(paymentSettingsQuery);
  const requests = useQuery({
    queryKey: ["admin-requests"],
    queryFn: async () => {
      const { data, error } = await supabase.from("workshop_requests")
        .select("*, group_sessions(session_date, second_session_date, theme), workshop_payments(id, amount_rub, kind, method, status, paid_at, note)")
        .order("created_at", { ascending: false }).order("id").limit(200);
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ["admin-requests"] }),
    queryClient.invalidateQueries({ queryKey: ["admin-groups"] }),
    queryClient.invalidateQueries({ queryKey: ["admin-dates"] }),
    queryClient.invalidateQueries({ queryKey: ["group-sessions"] }),
    queryClient.invalidateQueries({ queryKey: ["workshop-dates"] }),
  ]);
  const sendStatusEmail = useServerFn(notifyRequestStatus);
  const setStatus = useMutation({
    mutationFn: async (input: { id: string; status: string }) => {
      const { error } = await supabase.from("workshop_requests").update({ status: input.status }).eq("id", input.id);
      if (error) throw error;
      // Уведомление участнику не должно мешать самой смене статуса.
      await sendStatusEmail({ data: { requestId: input.id } }).catch(() => undefined);
    },
    onMutate: () => setProblem(""),
    onError: () => setProblem("Не удалось изменить статус."),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("workshop_requests").delete().eq("id", id);
      if (error) throw error;
    },
    onMutate: () => setProblem(""),
    onError: () => setProblem("Не удалось удалить заявку."),
    onSuccess: refresh,
  });

  const objectUrls = useRef<string[]>([]);
  useEffect(() => () => { for (const url of objectUrls.current) URL.revokeObjectURL(url); }, []);

  async function openFiles(id: string, paths: string[]) {
    // Файлы скачиваются от имени администратора при каждом открытии: ссылок, действующих без проверки прав, не создаётся.
    const bucket = supabase.storage.from("workshop-references");
    const results = await Promise.all(paths.map((path) => bucket.download(path)));
    const urls = results.flatMap((result) => (result.data ? [URL.createObjectURL(result.data)] : []));
    objectUrls.current.push(...urls);
    if (urls.length === 0) {
      setProblem("Не удалось открыть файлы заявки.");
      return;
    }
    setFiles((current) => ({ ...current, [id]: urls }));
  }

  function setFilter(key: "rq" | "rs" | "rg" | "rp", value: string) {
    void navigate({
      to: ".", replace: true, resetScroll: false,
      search: (prev) => {
        const next = { ...prev };
        if (value) next[key] = value; else delete next[key];
        return next;
      },
    });
  }
  function resetFilters() {
    void navigate({ to: ".", replace: true, resetScroll: false, search: { section: "requests" } });
  }

  const all = requests.data ?? [];
  const goals = [...new Set(all.map((request) => request.goal))].sort((a, b) => a.localeCompare(b, "ru"));
  const rows = all.map((request) => ({ request, plan: requestPaymentPlan(request, settings.data) }))
    .filter(({ request, plan }) => matchesRequestFilters(request, plan.state, filters));
  const filtered = Boolean(filters.search || filters.status || filters.goal || filters.payment);

  return (
    <section aria-label="Заявки">
      <div className="request-filters">
        <div className="request-search">
          <Search aria-hidden="true" />
          <Input type="search" aria-label="Поиск по заявкам" placeholder="Имя, контакт или комментарий"
            value={filters.search} onChange={(event) => setFilter("rq", event.target.value)} />
        </div>
        <Select value={filters.status || ALL} onValueChange={(value) => setFilter("rs", value === ALL ? "" : value)}>
          <SelectTrigger aria-label="Фильтр по статусу"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Все статусы</SelectItem>
            {requestStatuses.map((status) => <SelectItem key={status} value={status}>{requestStatusLabel(status)}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filters.goal || ALL} onValueChange={(value) => setFilter("rg", value === ALL ? "" : value)}>
          <SelectTrigger aria-label="Фильтр по мастер-классу"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Все мастер-классы</SelectItem>
            {filters.goal && !goals.includes(filters.goal) ? <SelectItem value={filters.goal}>{filters.goal}</SelectItem> : null}
            {goals.map((goal) => <SelectItem key={goal} value={goal}>{goal}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filters.payment || ALL} onValueChange={(value) => setFilter("rp", value === ALL ? "" : value)}>
          <SelectTrigger aria-label="Фильтр по оплате"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Любая оплата</SelectItem>
            {paymentFilterStates.map((state) => <SelectItem key={state} value={state}>{paymentStateLabel(state)}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <p role="status">Показано {rows.length} из {all.length} · последние 200 заявок, новые сверху</p>
        {filtered ? <Button variant="link" className="h-auto p-0" onClick={resetFilters}>Сбросить фильтры</Button> : null}
      </div>
      {requests.isPending ? <p role="status" className="mt-6 text-sm">Загружаем заявки…</p> : null}
      {requests.isError ? <p role="alert" className="mt-6 text-sm text-destructive">Не удалось загрузить заявки.</p> : null}
      {problem ? <p role="alert" className="mt-6 text-sm text-destructive">{problem}</p> : null}
      {requests.data && all.length === 0 ? <p className="mt-6 text-sm">Заявок пока нет.</p> : null}
      {all.length > 0 && rows.length === 0 ? <p className="mt-6 text-sm">Под выбранные фильтры заявок нет.</p> : null}
      <ul className="request-list">
        {rows.map(({ request, plan }) => {
          const paths = [...request.reference_paths, ...request.interior_paths];
          const opened = files[request.id];
          const expanded = open[request.id] === true;
          const kind = kindIcons[requestKind(request.goal)];
          const KindIcon = kind.icon;
          const dateText = request.group_sessions ? `${request.group_sessions.theme}, ${formatGroupDates(request.group_sessions.session_date, request.group_sessions.second_session_date)}`
            : request.booking_date ? formatGroupDate(request.booking_date) : "Дата не выбрана";
          const paymentText = plan.state === "prepaid" || (plan.state === "unpaid" && plan.paidRub > 0)
            ? `${paymentStateLabel(plan.state)} · ${formatWorkshopPrice(plan.paidRub)} из ${formatWorkshopPrice(plan.totalRub)}`
            : paymentStateLabel(plan.state);
          return (
            <li key={request.id} className="request-row" data-testid="admin-request" data-expanded={expanded ? "" : undefined}>
              <div className="admin-request-summary">
                <span className="request-kind" title={kind.label}><KindIcon aria-hidden="true" /><span className="sr-only">{kind.label}</span></span>
                <div className="min-w-0">
                  <h3 className="request-name">{request.name}</h3>
                  <p className="request-goal">{request.goal}</p>
                  <p className="request-meta">
                    <span><CalendarDays aria-hidden="true" />{dateText}</span>
                    <span><UserRound aria-hidden="true" />{request.participant_count ?? 1} чел.</span>
                    {request.estimated_price_rub ? <span>{formatWorkshopPrice(request.estimated_price_rub)}</span> : null}
                    {paths.length ? <span><Paperclip aria-hidden="true" />{paths.length}</span> : null}
                  </p>
                </div>
                <div className="request-chips">
                  <Chip icon={statusIcons[request.status] ?? Clock} tone={request.status}>{requestStatusLabel(request.status)}</Chip>
                  <Chip icon={paymentIcons[plan.state]} tone={`pay-${plan.state}`}>{paymentText}</Chip>
                </div>
                <Button variant="outline" size="sm" className="request-toggle" aria-expanded={expanded}
                  aria-controls={`request-${request.id}`}
                  onClick={() => setOpen((current) => ({ ...current, [request.id]: !expanded }))}>
                  {expanded ? "Свернуть" : "Подробнее"}<ChevronDown aria-hidden="true" data-open={expanded ? "" : undefined} />
                </Button>
              </div>
              {expanded ? (
                <div id={`request-${request.id}`} className="request-details">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm text-muted-foreground">
                      {request.contact} · {new Date(request.created_at).toLocaleString("ru-RU")}
                      {request.user_id ? " · есть кабинет" : ""}
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      <Select value={request.status} disabled={request.status === "cancelled"}
                        onValueChange={(status) => setStatus.mutate({ id: request.id, status })}>
                        <SelectTrigger className="w-44" aria-label="Статус заявки"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {requestStatuses.map((status) => <SelectItem key={status} value={status}>{requestStatusLabel(status)}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <AlertDialog>
                        <AlertDialogTrigger asChild><Button variant="outline" size="sm">Удалить</Button></AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Удалить заявку?</AlertDialogTitle>
                            <AlertDialogDescription>Заявка исчезнет без возможности восстановления. Место или дата освободятся.</AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Оставить</AlertDialogCancel>
                            <AlertDialogAction onClick={() => remove.mutate(request.id)}>Удалить</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                  <dl className="mt-5 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
                    <div><dt className="text-muted-foreground">Сценарий</dt><dd>{request.goal}</dd></div>
                    <div><dt className="text-muted-foreground">Дата</dt><dd>{request.group_sessions || request.booking_date ? dateText : "Согласовать"}</dd></div>
                    <div><dt className="text-muted-foreground">Участие</dt><dd>{request.participants} · {request.participant_count ?? 1} чел.</dd></div>
                    <div><dt className="text-muted-foreground">Стоимость</dt><dd>{request.estimated_price_rub ? formatWorkshopPrice(request.estimated_price_rub) : "—"}</dd></div>
                    <div><dt className="text-muted-foreground">Направление и жанр</dt><dd>{request.direction} · {request.genre}</dd></div>
                    {request.session_days ? <div><dt className="text-muted-foreground">Длительность</dt><dd>{workshopDurationLabel(request.session_days)}</dd></div> : null}
                    {request.painting_size ? <div><dt className="text-muted-foreground">Картина</dt><dd>{paintingSizeLabel(request.painting_size)}</dd></div> : null}
                    <div><dt className="text-muted-foreground">Материалы</dt><dd>{request.materials ?? "—"}</dd></div>
                    {request.artwork_title ? <div><dt className="text-muted-foreground">Картина Юлии</dt><dd>{request.artwork_title}</dd></div> : null}
                    {request.purpose ? <div><dt className="text-muted-foreground">Для чего картина</dt><dd>{request.purpose}</dd></div> : null}
                    {request.details_submitted_at ? <div><dt className="text-muted-foreground">Замысел получен</dt><dd>{new Date(request.details_submitted_at).toLocaleString("ru-RU")}</dd></div> : null}
                  </dl>
                  {request.idea ? <p className="mt-4 text-sm"><span className="text-muted-foreground">Замысел: </span>{request.idea}</p> : null}
                  {request.comment ? <p className="mt-4 text-sm"><span className="text-muted-foreground">Комментарий: </span>{request.comment}</p> : null}
                  <AdminRequestPayments request={request} />
                  {paths.length && !opened ? (
                    <Button variant="link" className="mt-3 h-auto p-0" onClick={() => void openFiles(request.id, paths)}>
                      Показать файлы ({paths.length})
                    </Button>
                  ) : null}
                  {opened ? (
                    <div className="mt-4 flex flex-wrap gap-3">
                      {opened.map((url, index) => (
                        <a key={url} href={url} target="_blank" rel="noreferrer">
                          <img src={url} alt={`Файл ${index + 1} из заявки`} className="h-28 w-28 border border-border object-cover" />
                        </a>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
