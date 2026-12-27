import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { formatGroupDate, formatGroupDates } from "@/lib/group-dates";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ListFilters } from "@/components/ListFilters";
import { useAdminListFilters } from "@/hooks/use-admin-list-filters";
import { supabase } from "@/integrations/supabase/client";
import { matchesText } from "@/lib/list-filters";
import { participantsCeiling } from "@/lib/workshop-types";
import { isOptionalHttpsUrl } from "@/lib/social-links";
import { formatWorkshopPrice } from "@/lib/workshop-pricing";
import { duplicateGroup } from "@/lib/admin-duplicates";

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

/* ---------- Группы ---------- */

type GroupForm = {
  id: string | null;
  date: string;
  secondDate: string;
  theme: string;
  description: string;
  price: string;
  capacity: string;
  seatsTaken: number;
  published: boolean;
  imagePath: string | null;
  image: string | null;
  file: File | null;
};

const emptyGroup: GroupForm = { id: null, date: "", secondDate: "", theme: "", description: "", price: "35000", capacity: "5", seatsTaken: 0, published: true, imagePath: null, image: null, file: null };

export function AdminGroups() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<GroupForm>(emptyGroup);
  const [problem, setProblem] = useState("");
  const [fileKey, setFileKey] = useState(0);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!form.file) {
      setFilePreview(null);
      return;
    }
    const url = URL.createObjectURL(form.file);
    setFilePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [form.file]);
  const groups = useQuery({
    queryKey: ["admin-groups"],
    queryFn: async () => {
      const { data, error } = await supabase.from("group_sessions")
        .select("id, session_date, second_session_date, theme, description, image_path, capacity, seats_taken, is_published, price_rub")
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
  const publish = useMutation({
    mutationFn: async ({ id, enabled }: { id: string; enabled: boolean }) => {
      const { data, error } = await supabase.from("group_sessions").update({ is_published: enabled }).eq("id", id).select("id");
      if (error || !data?.length) throw new Error("Не удалось изменить видимость группы.");
    },
    onMutate: () => setProblem(""),
    onError: (error) => setProblem(error.message),
    onSuccess: refresh,
  });
  const save = useMutation({
    mutationFn: async () => {
      const price = Number(form.price);
      if (!form.date) throw new Error("Укажите первый день группы.");
      if (form.secondDate && form.secondDate <= form.date) throw new Error("Второй день должен быть позже первого.");
      if (!form.theme.trim()) throw new Error("Укажите тему.");
      if (!Number.isInteger(price) || price < 1) throw new Error("Цена — целое число рублей больше нуля.");
      const capacity = Number(form.capacity);
      if (!Number.isInteger(capacity) || capacity < 1 || capacity > participantsCeiling) throw new Error(`Мест в группе — от 1 до ${participantsCeiling}.`);
      if (capacity < form.seatsTaken) throw new Error(`В группе уже занято мест: ${form.seatsTaken}. Меньше этого числа указать нельзя.`);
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
        session_date: form.date, second_session_date: form.secondDate || null, theme: form.theme.trim(), description: form.description.trim(),
        price_rub: price, capacity, is_published: form.published, image_path: imagePath,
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

  const today = moscowToday();
  const filters = useAdminListFilters();
  const everything = groups.data ?? [];
  const all = everything.filter((group) => (filters.f === "shown" ? group.is_published : filters.f === "hidden" ? !group.is_published
    : filters.f === "free" ? group.seats_taken < group.capacity : filters.f === "full" ? group.seats_taken >= group.capacity : true)
    && matchesText([group.theme, group.description, formatGroupDates(group.session_date, group.second_session_date)], filters.q));
  const isPast = (group: (typeof all)[number]) => (group.second_session_date ?? group.session_date) < today;
  const upcoming = all.filter((group) => !isPast(group)).reverse();
  const past = all.filter(isPast);
  const renderGroup = (group: (typeof all)[number]) => (
    <li key={group.id} className="grid grid-cols-[5rem_minmax(0,1fr)] gap-4 border border-border bg-card p-4" data-testid="admin-group">
      <div className="h-20 w-20 bg-muted">
        {group.image ? <img src={group.image} alt={`Пример картины: ${group.theme}`} className="h-full w-full object-cover" /> : null}
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-primary">{formatGroupDates(group.session_date, group.second_session_date)}</p>
        <h4 className="font-display text-2xl">{group.theme}</h4>
        <p className="mt-1 text-sm text-muted-foreground">
          {formatWorkshopPrice(group.price_rub)} за участника · занято {group.seats_taken} из {group.capacity}
          {group.is_published ? "" : " · скрыта"}
        </p>
        <div className="mt-3 flex items-center gap-3">
          <Switch id={`group-published-${group.id}`} checked={group.is_published}
            disabled={publish.isPending} onCheckedChange={(enabled) => publish.mutate({ id: group.id, enabled })} />
          <Label htmlFor={`group-published-${group.id}`}>{group.is_published ? "На сайте" : "Скрыта с сайта"}</Label>
        </div>
        <div className="mt-3 flex flex-wrap gap-3">
          <Button variant="outline" size="sm" onClick={() => {
            setForm({ id: group.id, date: group.session_date, secondDate: group.second_session_date ?? "", theme: group.theme, description: group.description,
              price: String(group.price_rub), capacity: String(group.capacity), seatsTaken: group.seats_taken, published: group.is_published, imagePath: group.image_path, image: group.image, file: null });
            setFileKey((key) => key + 1);
            formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}>Изменить</Button>
          <Button variant="outline" size="sm" onClick={() => {
            setProblem("");
            setForm(duplicateGroup({ id: group.id, date: group.session_date, secondDate: group.second_session_date ?? "", theme: group.theme,
              description: group.description, price: String(group.price_rub), capacity: String(group.capacity), seatsTaken: group.seats_taken,
              published: group.is_published, imagePath: group.image_path, image: group.image, file: null }));
            setFileKey((key) => key + 1);
            formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}>Дублировать</Button>
          <ConfirmDelete title="Удалить группу?" text="Группа исчезнет с сайта. Группу с заявками удалить нельзя."
            onConfirm={() => remove.mutate(group.id)} />
        </div>
      </div>
    </li>
  );

  return (
    <section aria-labelledby="admin-groups-title">
      <h2 id="admin-groups-title" className="font-display text-3xl">Группы</h2>
      <p className="account-section-description">
        Групповые мастер-классы на заданную тему: один или два дня, число мест задаётся для каждой группы. Опубликованные группы видны в записи на сайте.
      </p>
      <div className="mt-6 grid gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <form ref={formRef} className="grid scroll-mt-6 content-start gap-5 border border-border bg-card p-6" onSubmit={submit}>
        <h3 className="font-display text-2xl">{form.id ? "Изменить группу" : "Новая группа"}</h3>
        {!form.id && !form.published ? <p role="status" className="text-sm text-muted-foreground">Копия скрыта с сайта. Измените даты, тему и описание, затем сохраните. Заявки и занятые места не переносятся.</p> : null}
        <div className="grid items-end gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="group-date">Первый день</Label>
            <Input id="group-date" type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="group-second-date">Второй день (необязательно)</Label>
            <Input id="group-second-date" type="date" min={form.date || undefined} value={form.secondDate} onChange={(event) => setForm({ ...form, secondDate: event.target.value })} />
          </div>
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
        <div className="grid items-end gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="group-price">Цена за участника, ₽</Label>
            <Input id="group-price" type="number" min={1} step={1} value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="group-capacity">Мест в группе</Label>
            <Input id="group-capacity" type="number" min={1} max={participantsCeiling} step={1} value={form.capacity}
              onChange={(event) => setForm({ ...form, capacity: event.target.value })} />
          </div>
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
          <Button type="button" variant="outline" onClick={() => setPreviewOpen(true)}>Предпросмотр</Button>
          {form.id || form.theme ? <Button type="button" variant="outline" onClick={() => { setForm(emptyGroup); setProblem(""); setFileKey((key) => key + 1); }}>Отмена</Button> : null}
        </div>
      </form>
      <div className="min-w-0">
        <div className="-mt-5 mb-6">
          <ListFilters label="Поиск по группам" placeholder="Тема, описание или дата" query={filters.q} onQuery={(value) => filters.set("q", value)}
            select={{ label: "Фильтр по группам", all: "Все группы", value: filters.f, onChange: (value) => filters.set("f", value), options: [
              { value: "shown", label: "Показаны на сайте" }, { value: "hidden", label: "Скрытые" },
              { value: "free", label: "Есть свободные места" }, { value: "full", label: "Мест нет" },
            ] }}
            shown={all.length} total={everything.length} onReset={filters.reset} />
        </div>
        <h3 className="font-display text-2xl">Предстоящие{upcoming.length ? ` · ${upcoming.length}` : ""}</h3>
        {groups.isPending ? <p role="status" className="mt-4 text-sm">Загружаем группы…</p> : null}
        {groups.isError ? <p role="alert" className="mt-4 text-sm text-destructive">Не удалось загрузить группы.</p> : null}
        {groups.data && upcoming.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">Предстоящих групп нет. Добавьте новую — она появится в записи на сайте.</p> : null}
        <ul className="mt-4 grid gap-3">{upcoming.map(renderGroup)}</ul>
        {past.length ? (
          <details className="mt-8 border-t border-border pt-4">
            <summary className="cursor-pointer text-sm text-muted-foreground">Прошедшие группы · {past.length}</summary>
            <ul className="mt-4 grid gap-3">{past.map(renderGroup)}</ul>
          </details>
        ) : null}
      </div>
      </div>
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Предпросмотр группы</DialogTitle>
            <DialogDescription>Так тема и даты будут выглядеть в записи на сайте. Сохранять группу для предпросмотра не нужно.</DialogDescription>
          </DialogHeader>
          <article className="admin-group-preview group-session-card mt-3">
            <span className="group-session-image">
              {filePreview ?? form.image ? <img src={filePreview ?? form.image ?? ""} alt="Пример картины для предпросмотра" /> : <span className="grid h-full place-items-center p-6 text-sm text-muted-foreground">Здесь появится пример картины</span>}
            </span>
            <span className="group-session-body">
              <span className="group-session-date">{form.date ? formatGroupDates(form.date, form.secondDate || null) : "Дата не выбрана"}</span>
              <strong>{form.theme.trim() || "Тема группы"}</strong>
              <span className="group-session-text">{form.description.trim() || "Описание мастер-класса появится здесь."}</span>
              <span className="group-session-seats">{formatWorkshopPrice(Number(form.price) || 0)} за участника</span>
              <span className="group-session-seats">Свободно мест: {Math.max(0, (Number(form.capacity) || 0) - form.seatsTaken)} из {Number(form.capacity) || 0}</span>
            </span>
          </article>
        </DialogContent>
      </Dialog>
    </section>
  );
}

/* ---------- Окно расписания ---------- */

export function AdminScheduleSettings() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [problem, setProblem] = useState("");
  const settings = useQuery({
    queryKey: ["admin-schedule-settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("workshop_settings").select("schedule_modal_enabled").eq("id", true).single();
      if (error) throw error;
      return data;
    },
  });
  const save = useMutation({
    mutationFn: async (enabled: boolean) => {
      const { data, error } = await supabase.from("workshop_settings").update({ schedule_modal_enabled: enabled }).eq("id", true).select("id");
      if (error || data.length === 0) throw new Error("Не удалось сохранить настройку окна.");
    },
    onMutate: () => setProblem(""),
    onError: (error) => setProblem(error.message),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin-schedule-settings"] });
      await router.invalidate();
    },
  });
  return (
    <section aria-labelledby="schedule-settings-title" className="mt-10 max-w-2xl border border-border bg-card p-6">
      <h2 id="schedule-settings-title" className="font-display text-2xl">Всплывающее окно на главной</h2>
      <p className="mt-1 text-sm text-muted-foreground">Окно с ближайшими группами открывается у посетителя при входе на главную страницу. Выключите переключатель, чтобы оно не появлялось. Настройка доступна здесь и в разделе «Оформление».</p>
      <div className="mt-4 flex items-center gap-3">
        <Switch id="schedule-modal-enabled" checked={settings.data?.schedule_modal_enabled ?? true}
          disabled={settings.isPending || save.isPending} onCheckedChange={(enabled) => save.mutate(enabled)} />
        <Label htmlFor="schedule-modal-enabled">{settings.data?.schedule_modal_enabled ?? true ? "Окно включено" : "Окно выключено"}</Label>
      </div>
      {settings.isError || problem ? <p role="alert" className="mt-3 text-sm text-destructive">{problem || "Не удалось загрузить настройку."}</p> : null}
      {save.isSuccess ? <p role="status" className="mt-3 text-sm">Настройка сохранена.</p> : null}
    </section>
  );
}

/* ---------- Новогоднее оформление ---------- */

export function AdminSnowSettings() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [problem, setProblem] = useState("");
  const settings = useQuery({
    queryKey: ["admin-snow-settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("workshop_settings").select("snow_enabled").eq("id", true).single();
      if (error) throw error;
      return data;
    },
  });
  const save = useMutation({
    mutationFn: async (enabled: boolean) => {
      const { data, error } = await supabase.from("workshop_settings").update({ snow_enabled: enabled }).eq("id", true).select("id");
      if (error || data.length === 0) throw new Error("Не удалось сохранить настройку снега.");
    },
    onMutate: () => setProblem(""),
    onError: (error) => setProblem(error.message),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin-snow-settings"] });
      await router.invalidate();
    },
  });
  return (
    <section aria-labelledby="snow-settings-title" className="max-w-2xl border border-border bg-card p-6">
      <h2 id="snow-settings-title" className="font-display text-2xl">Снег на сайте</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Новогоднее настроение: на страницах сайта идёт лёгкий снег. В кабинете, панели и на странице оплаты его нет.
      </p>
      <div className="mt-4 flex items-center gap-3">
        <Switch id="snow-enabled" checked={settings.data?.snow_enabled ?? false}
          disabled={settings.isPending || save.isPending} onCheckedChange={(enabled) => save.mutate(enabled)} />
        <Label htmlFor="snow-enabled">Показывать снег посетителям</Label>
      </div>
      {settings.isError || problem ? <p role="alert" className="mt-3 text-sm text-destructive">{problem || "Не удалось загрузить настройку."}</p> : null}
      {save.isSuccess ? <p role="status" className="mt-3 text-sm">Настройка сохранена.</p> : null}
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
    <section aria-labelledby="admin-dates-title" className="max-w-2xl">
      <h2 id="admin-dates-title" className="font-display text-3xl">Свободные даты</h2>
      <p className="account-section-description">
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
    <section aria-labelledby="admin-price-title" className="max-w-md">
      <h2 id="admin-price-title" className="font-display text-3xl">Цена</h2>
      <p className="account-section-description">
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
    <section aria-labelledby="admin-socials-title" className="max-w-xl">
      <h2 id="admin-socials-title" className="font-display text-3xl">Соцсети</h2>
      <p className="account-section-description">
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
