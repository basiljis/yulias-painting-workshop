import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRouter } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { AdminRequestPayments } from "@/components/AdminRequestPayments";
import { formatGroupDate } from "@/components/GroupSessionPicker";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { notifyRequestStatus } from "@/lib/request-emails.functions";
import { requestStatusLabel, requestStatuses } from "@/lib/request-status";
import { isOptionalHttpsUrl } from "@/lib/social-links";
import { formatWorkshopPrice } from "@/lib/workshop-pricing";

const imageExtensions = new Map([["image/jpeg", "jpg"], ["image/png", "png"], ["image/webp", "webp"]]);

function moscowToday() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Moscow" }).format(new Date());
}

function ConfirmDelete({ title, text, onConfirm }: { title: string; text: string; onConfirm: () => void }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild><Button variant="outline" size="sm">Удалить</Button></AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{text}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Оставить</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>Удалить</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/* ---------- Заявки ---------- */

export function AdminRequests() {
  const queryClient = useQueryClient();
  const [files, setFiles] = useState<Record<string, string[]>>({});
  const [problem, setProblem] = useState("");
  const requests = useQuery({
    queryKey: ["admin-requests"],
    queryFn: async () => {
      const { data, error } = await supabase.from("workshop_requests")
        .select("*, group_sessions(session_date, theme), workshop_payments(id, amount_rub, kind, method, status, paid_at, note)")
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
      // Письмо участнику не должно мешать самой смене статуса.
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

  return (
    <section aria-label="Заявки">
      <p className="text-sm text-muted-foreground">Показаны последние 200 заявок, новые сверху.</p>
      {requests.isPending ? <p role="status" className="mt-6 text-sm">Загружаем заявки…</p> : null}
      {requests.isError ? <p role="alert" className="mt-6 text-sm text-destructive">Не удалось загрузить заявки.</p> : null}
      {problem ? <p role="alert" className="mt-6 text-sm text-destructive">{problem}</p> : null}
      {requests.data?.length === 0 ? <p className="mt-6 text-sm">Заявок пока нет.</p> : null}
      <ul className="mt-6 grid gap-4">
        {requests.data?.map((request) => {
          const paths = [...request.reference_paths, ...request.interior_paths];
          const opened = files[request.id];
          return (
            <li key={request.id} className="border border-border bg-card p-6" data-testid="admin-request">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <h3 className="font-display text-2xl">{request.name}</h3>
                  <p className="text-sm text-muted-foreground">{request.contact} · {new Date(request.created_at).toLocaleString("ru-RU")}</p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {request.user_id ? <Badge variant="secondary">Есть кабинет</Badge> : null}
                  <Select value={request.status} disabled={request.status === "cancelled"}
                    onValueChange={(status) => setStatus.mutate({ id: request.id, status })}>
                    <SelectTrigger className="w-44" aria-label="Статус заявки"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {requestStatuses.map((status) => <SelectItem key={status} value={status}>{requestStatusLabel(status)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <ConfirmDelete title="Удалить заявку?" onConfirm={() => remove.mutate(request.id)}
                    text="Заявка исчезнет без возможности восстановления. Место или дата освободятся." />
                </div>
              </div>
              <dl className="mt-5 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
                <div><dt className="text-muted-foreground">Сценарий</dt><dd>{request.goal}</dd></div>
                <div><dt className="text-muted-foreground">Дата</dt><dd>{
                  request.group_sessions ? `${request.group_sessions.theme}, ${formatGroupDate(request.group_sessions.session_date)}`
                    : request.booking_date ? formatGroupDate(request.booking_date) : "Согласовать"}</dd></div>
                <div><dt className="text-muted-foreground">Участие</dt><dd>{request.participants} · {request.participant_count ?? 1} чел.</dd></div>
                <div><dt className="text-muted-foreground">Стоимость</dt><dd>{request.estimated_price_rub ? formatWorkshopPrice(request.estimated_price_rub) : "—"}</dd></div>
                <div><dt className="text-muted-foreground">Направление и жанр</dt><dd>{request.direction} · {request.genre}</dd></div>
                <div><dt className="text-muted-foreground">Материалы</dt><dd>{request.materials ?? "—"}</dd></div>
                {request.artwork_title ? <div><dt className="text-muted-foreground">Картина Юлии</dt><dd>{request.artwork_title}</dd></div> : null}
              </dl>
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
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ---------- Группы ---------- */

type GroupForm = {
  id: string | null;
  date: string;
  theme: string;
  description: string;
  price: string;
  published: boolean;
  imagePath: string | null;
  file: File | null;
};

const emptyGroup: GroupForm = { id: null, date: "", theme: "", description: "", price: "35000", published: true, imagePath: null, file: null };

export function AdminGroups() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<GroupForm>(emptyGroup);
  const [problem, setProblem] = useState("");
  const [fileKey, setFileKey] = useState(0);
  const groups = useQuery({
    queryKey: ["admin-groups"],
    queryFn: async () => {
      const { data, error } = await supabase.from("group_sessions")
        .select("id, session_date, theme, description, image_path, capacity, seats_taken, is_published, price_rub")
        .order("session_date", { ascending: false }).order("id").limit(200);
      if (error) throw error;
      const paths = data.flatMap((row) => (row.image_path ? [row.image_path] : []));
      const urls = new Map<string, string>();
      if (paths.length) {
        const signed = await supabase.storage.from("workshop-themes").createSignedUrls(paths, 3600);
        for (const item of signed.data ?? []) if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
      }
      return data.map((row) => ({ ...row, image: row.image_path ? urls.get(row.image_path) ?? null : null }));
    },
  });
  const refresh = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ["admin-groups"] }),
    queryClient.invalidateQueries({ queryKey: ["group-sessions"] }),
  ]);
  const save = useMutation({
    mutationFn: async () => {
      const price = Number(form.price);
      if (!form.date) throw new Error("Укажите дату группы.");
      if (!form.theme.trim()) throw new Error("Укажите тему.");
      if (!Number.isInteger(price) || price < 1) throw new Error("Цена — целое число рублей больше нуля.");
      let imagePath = form.imagePath;
      if (form.file) {
        const extension = imageExtensions.get(form.file.type);
        if (!extension) throw new Error("Картинка должна быть в формате JPG, PNG или WebP.");
        const path = `${crypto.randomUUID()}.${extension}`;
        const upload = await supabase.storage.from("workshop-themes").upload(path, form.file, { contentType: form.file.type });
        if (upload.error) throw new Error("Не удалось загрузить картинку. Попробуйте файл меньшего размера.");
        imagePath = path;
      }
      const row = {
        session_date: form.date, theme: form.theme.trim(), description: form.description.trim(),
        price_rub: price, is_published: form.published, image_path: imagePath,
      };
      const result = form.id
        ? await supabase.from("group_sessions").update(row).eq("id", form.id)
        : await supabase.from("group_sessions").insert(row);
      if (result.error) throw new Error("Не удалось сохранить группу.");
    },
    onMutate: () => setProblem(""),
    onError: (error) => setProblem(error.message),
    onSuccess: async () => {
      setForm(emptyGroup);
      setFileKey((key) => key + 1);
      await refresh();
    },
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("group_sessions").delete().eq("id", id);
      if (error) throw new Error("В этой группе есть заявки, поэтому удалить её нельзя. Снимите её с публикации.");
    },
    onMutate: () => setProblem(""),
    onError: (error) => setProblem(error.message),
    onSuccess: refresh,
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <section aria-label="Группы" className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <form className="grid content-start gap-5 border border-border bg-card p-6" onSubmit={submit}>
        <h2 className="font-display text-3xl">{form.id ? "Изменить группу" : "Новая группа"}</h2>
        <div className="grid gap-2">
          <Label htmlFor="group-date">Дата</Label>
          <Input id="group-date" type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="group-theme">Тема</Label>
          <Input id="group-theme" value={form.theme} maxLength={120} onChange={(event) => setForm({ ...form, theme: event.target.value })} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="group-description">Описание</Label>
          <Textarea id="group-description" rows={4} value={form.description} maxLength={1000}
            onChange={(event) => setForm({ ...form, description: event.target.value })} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="group-price">Цена за участника, ₽</Label>
          <Input id="group-price" type="number" min={1} step={1} value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="group-image">Пример картины {form.imagePath ? "(заменить)" : ""}</Label>
          <Input key={fileKey} id="group-image" type="file" accept="image/jpeg,image/png,image/webp"
            onChange={(event) => setForm({ ...form, file: event.target.files?.[0] ?? null })} />
        </div>
        <div className="flex items-center gap-3">
          <Switch id="group-published" checked={form.published} onCheckedChange={(published) => setForm({ ...form, published })} />
          <Label htmlFor="group-published">Показывать на сайте</Label>
        </div>
        {problem ? <p role="alert" className="text-sm text-destructive">{problem}</p> : null}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={save.isPending}>{save.isPending ? "Сохраняем…" : form.id ? "Сохранить" : "Добавить группу"}</Button>
          {form.id ? <Button type="button" variant="outline" onClick={() => { setForm(emptyGroup); setFileKey((key) => key + 1); }}>Отмена</Button> : null}
        </div>
      </form>
      <div>
        {groups.isPending ? <p role="status" className="text-sm">Загружаем группы…</p> : null}
        {groups.isError ? <p role="alert" className="text-sm text-destructive">Не удалось загрузить группы.</p> : null}
        {groups.data?.length === 0 ? <p className="text-sm">Групп пока нет. Добавьте первую — она появится в записи на сайте.</p> : null}
        <ul className="grid gap-4">
          {groups.data?.map((group) => (
            <li key={group.id} className="grid grid-cols-[6rem_minmax(0,1fr)] gap-5 border border-border bg-card p-5" data-testid="admin-group">
              <div className="h-24 w-24 bg-muted">
                {group.image ? <img src={group.image} alt={`Пример картины: ${group.theme}`} className="h-full w-full object-cover" /> : null}
              </div>
              <div className="min-w-0">
                <p className="text-xs uppercase tracking-wider text-muted-foreground">{formatGroupDate(group.session_date)}</p>
                <h3 className="font-display text-2xl">{group.theme}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {formatWorkshopPrice(group.price_rub)} за участника · занято {group.seats_taken} из {group.capacity}
                  {group.is_published ? "" : " · скрыта"}
                  {group.session_date < moscowToday() ? " · прошла" : ""}
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <Button variant="outline" size="sm" onClick={() => {
                    setForm({ id: group.id, date: group.session_date, theme: group.theme, description: group.description,
                      price: String(group.price_rub), published: group.is_published, imagePath: group.image_path, file: null });
                    setFileKey((key) => key + 1);
                  }}>Изменить</Button>
                  <ConfirmDelete title="Удалить группу?" text="Группа исчезнет с сайта. Группу с заявками удалить нельзя."
                    onConfirm={() => remove.mutate(group.id)} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ---------- Свободные даты ---------- */

export function AdminDates() {
  const queryClient = useQueryClient();
  const [date, setDate] = useState("");
  const [problem, setProblem] = useState("");
  const dates = useQuery({
    queryKey: ["admin-dates"],
    queryFn: async () => {
      const { data, error } = await supabase.from("workshop_dates").select("date, is_available")
        .gte("date", moscowToday()).order("date").limit(400);
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ["admin-dates"] }),
    queryClient.invalidateQueries({ queryKey: ["workshop-dates"] }),
  ]);
  const add = useMutation({
    mutationFn: async () => {
      if (!date || date < moscowToday()) throw new Error("Выберите сегодняшнюю или будущую дату.");
      const { error } = await supabase.from("workshop_dates").insert({ date, is_available: true });
      if (error) throw new Error(error.code === "23505" ? "Эта дата уже есть в списке." : "Не удалось добавить дату.");
    },
    onMutate: () => setProblem(""),
    onError: (error) => setProblem(error.message),
    onSuccess: async () => {
      setDate("");
      await refresh();
    },
  });
  const toggle = useMutation({
    mutationFn: async (input: { date: string; available: boolean }) => {
      const { error } = await supabase.from("workshop_dates").update({ is_available: input.available }).eq("date", input.date);
      if (error) throw new Error("Не удалось изменить дату.");
    },
    onMutate: () => setProblem(""),
    onError: (error) => setProblem(error.message),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: async (value: string) => {
      const { error } = await supabase.from("workshop_dates").delete().eq("date", value);
      if (error) throw new Error("Не удалось удалить дату.");
    },
    onMutate: () => setProblem(""),
    onError: (error) => setProblem(error.message),
    onSuccess: refresh,
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    add.mutate();
  }

  return (
    <section aria-label="Свободные даты" className="max-w-2xl">
      <p className="text-sm text-muted-foreground">
        Даты первого сеанса для персональных мастер-классов. После записи дата закрывается сама; закрыть или открыть её можно и вручную.
      </p>
      <form className="mt-6 flex flex-wrap items-end gap-4" onSubmit={submit}>
        <div className="grid gap-2">
          <Label htmlFor="new-date">Новая дата</Label>
          <Input id="new-date" type="date" value={date} min={moscowToday()} onChange={(event) => setDate(event.target.value)} />
        </div>
        <Button type="submit" disabled={add.isPending}>Добавить дату</Button>
      </form>
      {problem ? <p role="alert" className="mt-4 text-sm text-destructive">{problem}</p> : null}
      {dates.isPending ? <p role="status" className="mt-6 text-sm">Загружаем даты…</p> : null}
      {dates.isError ? <p role="alert" className="mt-6 text-sm text-destructive">Не удалось загрузить даты.</p> : null}
      {dates.data?.length === 0 ? <p className="mt-6 text-sm">Будущих дат нет.</p> : null}
      <ul className="mt-6 grid gap-2">
        {dates.data?.map((item) => (
          <li key={item.date} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border border-border bg-card px-5 py-3" data-testid="admin-date">
            <span className="min-w-0 text-sm">
              {formatGroupDate(item.date)}
              <span className="ml-2 text-muted-foreground">{item.is_available ? "свободна" : "занята или закрыта"}</span>
            </span>
            <span className="flex items-center gap-4">
              <Switch checked={item.is_available} aria-label={`Дата ${item.date} открыта для записи`}
                onCheckedChange={(available) => toggle.mutate({ date: item.date, available })} />
              <ConfirmDelete title="Удалить дату?" text="Дата исчезнет из календаря записи."
                onConfirm={() => remove.mutate(item.date)} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---------- Цена ---------- */

export function AdminPrice() {
  const queryClient = useQueryClient();
  const [price, setPrice] = useState("");
  const [problem, setProblem] = useState("");
  const current = useQuery({
    queryKey: ["admin-price"],
    queryFn: async () => {
      const { data, error } = await supabase.from("workshop_settings").select("price_per_person_rub").maybeSingle();
      if (error) throw error;
      return data?.price_per_person_rub ?? null;
    },
  });
  useEffect(() => {
    if (current.data) setPrice(String(current.data));
  }, [current.data]);
  const save = useMutation({
    mutationFn: async () => {
      const value = Number(price);
      if (!Number.isInteger(value) || value < 1) throw new Error("Цена — целое число рублей больше нуля.");
      const { error } = await supabase.from("workshop_settings").update({ price_per_person_rub: value }).eq("id", true);
      if (error) throw new Error("Не удалось сохранить цену.");
    },
    onMutate: () => setProblem(""),
    onError: (error) => setProblem(error.message),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-price"] }),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <section aria-label="Цена" className="max-w-md">
      <p className="text-sm text-muted-foreground">
        Цена персонального мастер-класса за одного участника. Она показывается на сайте и умножается на число участников в заявке.
        Цена группового занятия задаётся у каждой группы отдельно.
      </p>
      <form className="mt-6 grid gap-5 border border-border bg-card p-6" onSubmit={submit}>
        <div className="grid gap-2">
          <Label htmlFor="base-price">Цена за участника, ₽</Label>
          <Input id="base-price" type="number" min={1} step={1} value={price} onChange={(event) => setPrice(event.target.value)} />
        </div>
        {problem ? <p role="alert" className="text-sm text-destructive">{problem}</p> : null}
        {save.isSuccess ? <p role="status" className="text-sm">Цена сохранена.</p> : null}
        <Button type="submit" disabled={save.isPending || current.isPending}>{save.isPending ? "Сохраняем…" : "Сохранить цену"}</Button>
      </form>
    </section>
  );
}

/* ---------- Социальные сети ---------- */

export function AdminSocialLinks() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [links, setLinks] = useState({ telegram: "", instagram: "", whatsapp: "" });
  const [problem, setProblem] = useState("");
  const current = useQuery({
    queryKey: ["admin-social-links"],
    queryFn: async () => {
      const { data, error } = await supabase.from("workshop_settings")
        .select("telegram_url, instagram_url, whatsapp_url").maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  useEffect(() => {
    if (current.data) setLinks({
      telegram: current.data.telegram_url,
      instagram: current.data.instagram_url,
      whatsapp: current.data.whatsapp_url,
    });
  }, [current.data]);
  const save = useMutation({
    mutationFn: async () => {
      const row = {
        telegram_url: links.telegram.trim(),
        instagram_url: links.instagram.trim(),
        whatsapp_url: links.whatsapp.trim(),
      };
      if (!Object.values(row).every(isOptionalHttpsUrl)) {
        throw new Error("Каждая ссылка должна начинаться с https:// или поле должно быть пустым.");
      }
      const { error } = await supabase.from("workshop_settings").update(row).eq("id", true);
      if (error) throw new Error("Не удалось сохранить ссылки.");
    },
    onMutate: () => setProblem(""),
    onError: (error) => setProblem(error.message),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin-social-links"] });
      await router.invalidate({ sync: true });
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <section aria-label="Социальные сети" className="max-w-xl">
      <p className="text-sm text-muted-foreground">
        Эти ссылки открываются по иконкам под названием мастерской в подвале. Оставьте поле пустым, чтобы скрыть иконку.
      </p>
      <form className="mt-6 grid gap-5 border border-border bg-card p-6" onSubmit={submit}>
        <div className="grid gap-2">
          <Label htmlFor="social-telegram">Telegram</Label>
          <Input id="social-telegram" type="url" maxLength={500} value={links.telegram}
            onChange={(event) => setLinks({ ...links, telegram: event.target.value })} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="social-instagram">Instagram</Label>
          <Input id="social-instagram" type="url" maxLength={500} value={links.instagram}
            onChange={(event) => setLinks({ ...links, instagram: event.target.value })} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="social-whatsapp">WhatsApp</Label>
          <Input id="social-whatsapp" type="url" maxLength={500} value={links.whatsapp}
            onChange={(event) => setLinks({ ...links, whatsapp: event.target.value })} />
        </div>
        {current.isError ? <p role="alert" className="text-sm text-destructive">Не удалось загрузить ссылки.</p> : null}
        {problem ? <p role="alert" className="text-sm text-destructive">{problem}</p> : null}
        {save.isSuccess ? <p role="status" className="text-sm">Ссылки сохранены.</p> : null}
        <Button type="submit" disabled={save.isPending || current.isPending}>{save.isPending ? "Сохраняем…" : "Сохранить ссылки"}</Button>
      </form>
    </section>
  );
}

/* ---------- Контакты ---------- */
export function AdminDirections() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [directions, setDirections] = useState("");
  const current = useQuery({
    queryKey: ["admin-directions"],
    queryFn: async () => {
      const { data, error } = await supabase.from("workshop_settings").select("directions").eq("id", true).single();
      if (error) throw error;
      return data.directions;
    },
  });
  useEffect(() => { if (current.data !== undefined) setDirections(current.data); }, [current.data]);
  const save = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.from("workshop_settings")
        .update({ directions: directions.trim() }).eq("id", true).select("id").single();
      if (error || !data) throw new Error("Не удалось сохранить инструкцию.");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin-directions"] });
      await router.invalidate({ sync: true });
    },
  });
  return (
    <section aria-label="Контакты и проход" className="max-w-xl">
      <h2 className="font-display text-3xl">Контакты и проход</h2>
      <p className="mt-3 text-sm text-muted-foreground">Москва, Малый Каковинский переулок, 3. Инструкция публикуется на странице «Контакты». Пустое поле скрывает этот раздел.</p>
      <form className="mt-6 grid gap-5 border border-border bg-card p-6" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
        <div className="grid gap-2">
          <Label htmlFor="workshop-directions">Как пройти на мастер-класс</Label>
          <Textarea id="workshop-directions" rows={8} maxLength={5000} value={directions}
            onChange={(event) => { setDirections(event.target.value); save.reset(); }} />
          <p className="text-xs text-muted-foreground">Укажите ближайшее метро, вход, этаж и ориентиры.</p>
        </div>
        {current.isError ? <p role="alert">Не удалось загрузить инструкцию.</p> : null}
        {save.isError ? <p role="alert">{save.error.message}</p> : null}
        {save.isSuccess ? <p role="status">Инструкция сохранена.</p> : null}
        <Button type="submit" disabled={save.isPending || current.isPending || current.isError}>{save.isPending ? "Сохраняем…" : "Сохранить инструкцию"}</Button>
      </form>
    </section>
  );
}
