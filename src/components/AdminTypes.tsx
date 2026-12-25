import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { Copy, Pencil, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";

import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ListFilters } from "@/components/ListFilters";
import { useAdminListFilters } from "@/hooks/use-admin-list-filters";
import { supabase } from "@/integrations/supabase/client";
import { matchesText } from "@/lib/list-filters";
import { groupGoal } from "@/lib/workshop-schema";
import { formatWorkshopPrice } from "@/lib/workshop-pricing";
import { capacityTextFor, defaultMaxParticipants, isBuiltInType, participantsCeiling, workshopFilterGroups } from "@/lib/workshop-types";
import { workshopSlug } from "@/lib/workshop-slug";
import { duplicateWorkshop } from "@/lib/admin-duplicates";

const imageExtensions = new Map([["image/jpeg", "jpg"], ["image/png", "png"], ["image/webp", "webp"]]);

type TypeForm = {
  isNew: boolean; goal: string; note: string; description: string; details: string; steps: string; capacity: string; maxParticipants: string;
  image: string | null; secondImage: string | null;
  seoTitle: string; metaDescription: string; h1: string;
  price: string; tags: string[]; published: boolean; imagePath: string | null; file: File | null;
  imageTitle: string; imageAuthor: string; imageYear: string;
  secondImagePath: string | null; secondFile: File | null;
  secondImageTitle: string; secondImageAuthor: string; secondImageYear: string;
};

const emptyType: TypeForm = {
  isNew: true, goal: "", note: "", description: "", details: "", steps: "", capacity: capacityTextFor(defaultMaxParticipants), maxParticipants: String(defaultMaxParticipants),
  image: null, secondImage: null,
  seoTitle: "", metaDescription: "", h1: "",
  price: "", tags: [], published: true, imagePath: null, file: null, secondImagePath: null, secondFile: null,
  imageTitle: "", imageAuthor: "", imageYear: "", secondImageTitle: "", secondImageAuthor: "", secondImageYear: "",
};

export function AdminTypes() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [form, setForm] = useState<TypeForm | null>(null);
  const [problem, setProblem] = useState("");
  const [saved, setSaved] = useState("");
  const types = useQuery({
    queryKey: ["admin-types"],
    queryFn: async () => {
      const { data, error } = await supabase.from("workshop_types")
        .select("goal, note, description, details, steps, seo_title, meta_description, h1, capacity_text, max_participants, price_rub, image_path, image_title, image_author, image_year, second_image_path, second_image_title, second_image_author, second_image_year, tags, is_published, sort_order")
        .order("sort_order").order("goal").limit(100);
      if (error) throw error;
      const paths = data.flatMap((row) => [row.image_path, row.second_image_path].filter((path): path is string => Boolean(path)));
      const urls = new Map<string, string>();
      if (paths.length) {
        const signed = await supabase.storage.from("workshop-themes").createSignedUrls(paths, 3600);
        for (const item of signed.data ?? []) if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
      }
      return data.map((row) => ({ ...row, image: row.image_path ? urls.get(row.image_path) ?? null : null,
        secondImage: row.second_image_path ? urls.get(row.second_image_path) ?? null : null }));
    },
  });
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["admin-types"] });
    await router.invalidate();
  };
  const save = useMutation({
    mutationFn: async (input: TypeForm) => {
      const goal = input.goal.trim();
      const price = input.price.trim() === "" ? null : Number(input.price);
      if (goal.length < 2) throw new Error("Укажите название мастер-класса.");
      if (!input.description.trim()) throw new Error("Заполните описание в карточке.");
      if (!input.details.trim()) throw new Error("Заполните текст «Подробнее».");
      if (input.seoTitle.trim().length < 2) throw new Error("Заполните SEO title.");
      if (input.metaDescription.trim().length < 20) throw new Error("Meta description должно содержать не меньше 20 символов.");
      if (input.h1.trim().length < 2) throw new Error("Заполните H1 страницы.");
      if (!input.capacity.trim()) throw new Error("Укажите, на сколько человек рассчитан мастер-класс.");
      const maxParticipants = Number(input.maxParticipants);
      if (!Number.isInteger(maxParticipants) || maxParticipants < 1 || maxParticipants > participantsCeiling) throw new Error(`Максимум участников — целое число от 1 до ${participantsCeiling}.`);
      if (price !== null && (!Number.isInteger(price) || price < 1)) throw new Error("Цена — целое число рублей больше нуля или пустое поле.");
      let imagePath = input.imagePath;
      if (input.file) {
        const extension = imageExtensions.get(input.file.type);
        if (!extension) throw new Error("Картина должна быть в формате JPG, PNG или WebP.");
        const path = `types/${crypto.randomUUID()}.${extension}`;
        const upload = await supabase.storage.from("workshop-themes").upload(path, input.file, { contentType: input.file.type });
        if (upload.error) throw new Error("Не удалось загрузить картину. Попробуйте файл меньшего размера.");
        imagePath = path;
      }
      let secondImagePath = input.secondImagePath;
      if (input.secondFile) {
        const extension = imageExtensions.get(input.secondFile.type);
        if (!extension) throw new Error("Вторая фотография должна быть в формате JPG, PNG или WebP.");
        const path = `types/${crypto.randomUUID()}.${extension}`;
        const upload = await supabase.storage.from("workshop-themes").upload(path, input.secondFile, { contentType: input.secondFile.type });
        if (upload.error) throw new Error("Не удалось загрузить вторую фотографию. Попробуйте файл меньшего размера.");
        secondImagePath = path;
      }
      const row = {
        note: input.note.trim(), description: input.description.trim(), details: input.details.trim(), steps: input.steps.trim(),
        seo_title: input.seoTitle.trim(), meta_description: input.metaDescription.trim(), h1: input.h1.trim(),
        capacity_text: input.capacity.trim(), max_participants: maxParticipants, price_rub: price, image_path: imagePath, second_image_path: secondImagePath, tags: input.tags, is_published: input.published,
        image_title: input.imageTitle.trim() || null, image_author: input.imageAuthor.trim() || null, image_year: input.imageYear.trim() || null,
        second_image_title: input.secondImageTitle.trim() || null, second_image_author: input.secondImageAuthor.trim() || null, second_image_year: input.secondImageYear.trim() || null,
      };
      if (input.isNew) {
        const sortOrder = Math.max(0, ...(types.data?.map((type) => type.sort_order) ?? [])) + 1;
        const { error } = await supabase.from("workshop_types").insert({ ...row, goal, slug: workshopSlug(goal), sort_order: sortOrder });
        if (error) throw new Error(error.code === "23505" ? "Мастер-класс с таким названием уже есть." : "Не удалось добавить мастер-класс.");
      } else {
        const { data, error } = await supabase.from("workshop_types").update(row).eq("goal", goal).select("goal");
        if (error || data.length === 0) throw new Error("Не удалось сохранить изменения.");
      }
      return goal;
    },
    onMutate: () => { setProblem(""); setSaved(""); },
    onError: (error) => setProblem(error.message),
    onSuccess: async (goal) => {
      setForm(null);
      setSaved(`«${goal}» — изменения сохранены.`);
      await refresh();
    },
  });
  const toggle = useMutation({
    mutationFn: async (input: { goal: string; published: boolean }) => {
      const { data, error } = await supabase.from("workshop_types").update({ is_published: input.published }).eq("goal", input.goal).select("goal");
      if (error || data.length === 0) throw new Error("Не удалось изменить показ на сайте.");
      return input;
    },
    onMutate: () => { setProblem(""); setSaved(""); },
    onError: (error) => setProblem(error.message),
    onSuccess: async (input) => {
      setSaved(input.published ? `«${input.goal}» снова показывается на сайте.` : `«${input.goal}» скрыт с сайта.`);
      await refresh();
    },
  });
  const filters = useAdminListFilters();
  const all = types.data ?? [];
  const shown = all.filter((type) => (filters.f === "shown" ? type.is_published : filters.f === "hidden" ? !type.is_published
    : filters.f ? type.tags.includes(filters.f) : true)
    && matchesText([type.goal, type.note, type.description, ...type.tags], filters.q));
  const remove = useMutation({
    mutationFn: async (goal: string) => {
      const { error } = await supabase.from("workshop_types").delete().eq("goal", goal);
      if (error) throw new Error("Не удалось удалить мастер-класс.");
      return goal;
    },
    onMutate: () => { setProblem(""); setSaved(""); },
    onError: (error) => setProblem(error.message),
    onSuccess: async (goal) => {
      setSaved(`«${goal}» удалён.`);
      await refresh();
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (form) save.mutate(form);
  }

  return (
    <section aria-labelledby="admin-types-title">
      <h2 id="admin-types-title" className="font-display text-3xl">Типы мастер-классов</h2>
      <p className="account-section-description">
        Карточки раздела «Возможности» на главной странице. У каждого типа можно задать картину, описание, число участников,
        стоимость, подробный текст, отдельные SEO title, meta description и H1, а также отметки фильтров.
        Переключатель в столбце «На сайте» сразу скрывает карточку или возвращает её.
      </p>
      {saved ? <p role="status" className="mt-6 text-sm">{saved}</p> : null}
      {!form && problem ? <p role="alert" className="mt-6 text-sm text-destructive">{problem}</p> : null}
      {types.isPending ? <p role="status" className="mt-6 text-sm">Загружаем типы…</p> : null}
      {types.isError ? <p role="alert" className="mt-6 text-sm text-destructive">Не удалось загрузить типы мастер-классов.</p> : null}
      {form ? (
        <form className="mt-6 grid max-w-2xl gap-5 border border-border bg-card p-6" onSubmit={submit}
          aria-label={form.isNew ? "Новый мастер-класс" : `Изменить: ${form.goal}`}>
          <h3 className="font-display text-2xl">{form.isNew ? "Новый мастер-класс" : form.goal}</h3>
          {form.isNew && !form.published ? <p role="status" className="text-sm text-muted-foreground">Копия скрыта с сайта. Измените название и тексты перед сохранением. Исходный мастер-класс и его заявки не изменятся.</p> : null}
          {form.isNew ? (
            <div className="grid gap-2">
              <Label htmlFor="type-goal">Название</Label>
              <Input id="type-goal" maxLength={120} value={form.goal} onChange={(event) => setForm({ ...form, goal: event.target.value })} />
              <p className="text-xs text-muted-foreground">Название сохраняется в заявках, поэтому после создания его нельзя изменить.</p>
            </div>
          ) : null}
          <div className="grid gap-2">
            <Label htmlFor="type-note">Короткая подпись над названием</Label>
            <Input id="type-note" maxLength={120} value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="type-image">Картина {form.imagePath ? "(заменить)" : "(пока показывается картина по умолчанию)"}</Label>
            {form.image && !form.file ? <img src={form.image} alt="Сейчас на сайте: первая картина" className="h-40 w-40 border border-border object-cover" /> : null}
            <Input id="type-image" type="file" accept="image/jpeg,image/png,image/webp"
              onChange={(event) => setForm({ ...form, file: event.target.files?.[0] ?? null })} />
            <div className="grid gap-2 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_6.5rem]">
              <Input aria-label="Название первой картины" maxLength={160} placeholder="Название картины" value={form.imageTitle} onChange={(event) => setForm({ ...form, imageTitle: event.target.value })} />
              <Input aria-label="Автор первой картины" maxLength={120} placeholder="Автор" value={form.imageAuthor} onChange={(event) => setForm({ ...form, imageAuthor: event.target.value })} />
              <Input aria-label="Год первой картины" maxLength={20} placeholder="Год" value={form.imageYear} onChange={(event) => setForm({ ...form, imageYear: event.target.value })} />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="type-second-image">Вторая фотография {form.secondImagePath ? "(заменить)" : "(необязательно)"}</Label>
            {form.secondImage && form.secondImagePath && !form.secondFile ? <img src={form.secondImage} alt="Сейчас на сайте: вторая фотография" className="h-40 w-40 border border-border object-cover" /> : null}
            <Input id="type-second-image" type="file" accept="image/jpeg,image/png,image/webp"
              onChange={(event) => setForm({ ...form, secondFile: event.target.files?.[0] ?? null })} />
            <div className="grid gap-2 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_6.5rem]">
              <Input aria-label="Название второй картины" maxLength={160} placeholder="Название картины" value={form.secondImageTitle} onChange={(event) => setForm({ ...form, secondImageTitle: event.target.value })} />
              <Input aria-label="Автор второй картины" maxLength={120} placeholder="Автор" value={form.secondImageAuthor} onChange={(event) => setForm({ ...form, secondImageAuthor: event.target.value })} />
              <Input aria-label="Год второй картины" maxLength={20} placeholder="Год" value={form.secondImageYear} onChange={(event) => setForm({ ...form, secondImageYear: event.target.value })} />
            </div>
            <p className="text-xs text-muted-foreground">Две фотографии можно переключать на странице мастер-класса.</p>
            {form.secondImagePath ? <Button type="button" variant="outline" onClick={() => setForm({ ...form, secondImagePath: null, secondImage: null, secondFile: null, secondImageTitle: "", secondImageAuthor: "", secondImageYear: "" })}>Убрать вторую фотографию</Button> : null}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="type-description">Описание в карточке</Label>
            <Textarea id="type-description" rows={3} maxLength={600} value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="type-seo-title">SEO title</Label>
            <Input id="type-seo-title" maxLength={160} value={form.seoTitle}
              onChange={(event) => setForm({ ...form, seoTitle: event.target.value })} />
            <p className="text-xs text-muted-foreground">Заголовок страницы в поиске и на вкладке браузера.</p>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="type-meta-description">Meta description</Label>
            <Textarea id="type-meta-description" rows={3} minLength={20} maxLength={320} value={form.metaDescription}
              onChange={(event) => setForm({ ...form, metaDescription: event.target.value })} />
            <p className="text-xs text-muted-foreground">Самостоятельное описание для поисковой выдачи, от 20 до 320 символов.</p>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="type-h1">H1 на странице мастер-класса</Label>
            <Input id="type-h1" maxLength={160} value={form.h1}
              onChange={(event) => setForm({ ...form, h1: event.target.value })} />
            <p className="text-xs text-muted-foreground">Видимый главный заголовок страницы, отдельный от названия карточки.</p>
          </div>
          {form.goal === groupGoal ? (
            <p className="text-sm text-muted-foreground">Число мест в группе задаётся отдельно для каждой даты — в подразделе «Группы».</p>
          ) : (
            <div className="grid gap-2">
              <Label htmlFor="type-max">Максимум участников в одной заявке</Label>
              <Input id="type-max" type="number" min={1} max={participantsCeiling} step={1} className="max-w-40" value={form.maxParticipants}
                onChange={(event) => {
                  const next = event.target.value;
                  const previous = Number(form.maxParticipants);
                  const followsNumber = Number.isInteger(previous) && form.capacity.trim() === capacityTextFor(previous);
                  const value = Number(next);
                  setForm({ ...form, maxParticipants: next,
                    capacity: followsNumber && Number.isInteger(value) && value >= 1 && value <= participantsCeiling ? capacityTextFor(value) : form.capacity });
                }} />
              <p className="text-xs text-muted-foreground">Больше этого числа посетитель не сможет указать в заявке. От 1 до {participantsCeiling}.</p>
            </div>
          )}
          <div className="grid gap-2">
            <Label htmlFor="type-capacity">Подпись в карточке: на сколько человек</Label>
            <Input id="type-capacity" maxLength={120} value={form.capacity}
              onChange={(event) => setForm({ ...form, capacity: event.target.value })} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="type-price">Стоимость за участника, ₽</Label>
            <Input id="type-price" type="number" min={1} step={1} value={form.price} placeholder="Общая цена"
              onChange={(event) => setForm({ ...form, price: event.target.value })} />
            <p className="text-xs text-muted-foreground">Оставьте пустым, чтобы действовала общая цена из раздела «Цена».</p>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="type-details">Текст «Подробнее»</Label>
            <Textarea id="type-details" rows={6} maxLength={3000} value={form.details}
              onChange={(event) => setForm({ ...form, details: event.target.value })} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="type-steps">Как это проходит</Label>
            <Textarea id="type-steps" rows={7} maxLength={3000} value={form.steps}
              onChange={(event) => setForm({ ...form, steps: event.target.value })} />
            <p className="text-xs text-muted-foreground">Каждая строка — отдельный пункт списка в окне «Подробнее».</p>
          </div>
          {workshopFilterGroups.map((group) => (
            <fieldset key={group.label} className="grid gap-3">
              <legend className="mb-2 text-sm font-medium">Фильтр «{group.label}»</legend>
              <div className="flex flex-wrap gap-x-6 gap-y-3">
                {group.tags.map((tag) => (
                  <span key={tag} className="flex items-center gap-2">
                    <Checkbox id={`type-tag-${tag}`} checked={form.tags.includes(tag)}
                      onCheckedChange={(checked) => setForm({ ...form,
                        tags: checked === true ? [...form.tags, tag] : form.tags.filter((item) => item !== tag) })} />
                    <Label htmlFor={`type-tag-${tag}`}>{tag}</Label>
                  </span>
                ))}
              </div>
            </fieldset>
          ))}
          <div className="flex items-center gap-3">
            <Switch id="type-published" checked={form.published} onCheckedChange={(published) => setForm({ ...form, published })} />
            <Label htmlFor="type-published">Показывать на сайте</Label>
          </div>
          {problem ? <p role="alert" className="text-sm text-destructive">{problem}</p> : null}
          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={save.isPending}>{save.isPending ? "Сохраняем…" : form.isNew ? "Добавить мастер-класс" : "Сохранить"}</Button>
            <Button type="button" variant="outline" onClick={() => { setForm(null); setProblem(""); }}>Отмена</Button>
          </div>
        </form>
      ) : (
        <>
          <Button className="mt-6" onClick={() => { setSaved(""); setProblem(""); setForm(emptyType); }}>Добавить мастер-класс</Button>
          <ListFilters label="Поиск по карточкам" placeholder="Название, описание или отметка" query={filters.q} onQuery={(value) => filters.set("q", value)}
            select={{ label: "Фильтр по карточкам", all: "Все карточки", value: filters.f, onChange: (value) => filters.set("f", value), options: [
              { value: "shown", label: "Показаны на сайте" }, { value: "hidden", label: "Скрытые" },
              ...workshopFilterGroups.flatMap((group) => group.tags.map((tag) => ({ value: tag, label: `${group.label}: ${tag}` }))),
            ] }}
            shown={shown.length} total={all.length} onReset={filters.reset} />
          {all.length > 0 && shown.length === 0 ? <p className="mt-6 text-sm">Под выбранные фильтры карточек нет.</p> : null}
          {shown.length ? (
          <div className="mt-4 border border-border bg-card">
          <Table className="admin-type-table">
            <TableHeader>
              <TableRow>
                <TableHead>Мастер-класс</TableHead>
                <TableHead className="hidden md:table-cell">Участников</TableHead>
                <TableHead className="hidden md:table-cell">Цена</TableHead>
                <TableHead className="hidden xl:table-cell">Отметки</TableHead>
                <TableHead>На сайте</TableHead>
                <TableHead className="text-right"><span className="sr-only">Действия</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
            {shown.map((type) => {
              const people = type.goal === groupGoal ? "по местам группы" : `до ${type.max_participants}`;
              const price = type.price_rub ? formatWorkshopPrice(type.price_rub) : "общая цена";
              return (
              <TableRow key={type.goal} data-testid="admin-type" data-hidden={type.is_published ? undefined : ""}>
                <TableCell>
                  <div className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-center gap-3">
                    <div className="h-14 w-14 bg-muted">
                      {type.image ? <img src={type.image} alt={`Картина: ${type.goal}`} className="h-full w-full object-cover" /> : null}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-xl leading-tight">{type.goal}</h3>
                      <p className="mt-1 text-xs text-muted-foreground md:hidden">{people} · {price}</p>
                      {type.image_path ? null : <p className="mt-1 text-xs text-muted-foreground">картина по умолчанию</p>}
                    </div>
                  </div>
                </TableCell>
                <TableCell className="hidden whitespace-nowrap md:table-cell">{people}</TableCell>
                <TableCell className="hidden whitespace-nowrap md:table-cell">{price}</TableCell>
                <TableCell className="hidden text-xs text-muted-foreground xl:table-cell">{type.tags.length ? type.tags.join(" · ") : "Без отметок"}</TableCell>
                <TableCell data-keep="">
                  <span className="flex items-center gap-2">
                    <Switch aria-label={`Показывать на сайте: ${type.goal}`} checked={type.is_published} disabled={toggle.isPending}
                      onCheckedChange={(published) => toggle.mutate({ goal: type.goal, published })} />
                    <span className="hidden text-xs text-muted-foreground sm:inline">{type.is_published ? "Показан" : "Скрыт"}</span>
                  </span>
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" size="icon" aria-label={`Дублировать: ${type.goal}`} title="Дублировать" onClick={() => {
                      setSaved(""); setProblem("");
                      setForm(duplicateWorkshop({ isNew: false, goal: type.goal, note: type.note, description: type.description, details: type.details,
                        steps: type.steps, seoTitle: type.seo_title, metaDescription: type.meta_description, h1: type.h1,
                        capacity: type.capacity_text, maxParticipants: String(type.max_participants), image: type.image, secondImage: type.secondImage,
                        price: type.price_rub ? String(type.price_rub) : "", tags: type.tags, published: type.is_published, imagePath: type.image_path, file: null,
                        imageTitle: type.image_title ?? "", imageAuthor: type.image_author ?? "", imageYear: type.image_year ?? "",
                        secondImagePath: type.second_image_path, secondFile: null, secondImageTitle: type.second_image_title ?? "",
                        secondImageAuthor: type.second_image_author ?? "", secondImageYear: type.second_image_year ?? "" }, all.map((item) => item.goal)));
                    }}><Copy aria-hidden="true" /></Button>
                    <Button variant="ghost" size="icon" aria-label={`Изменить: ${type.goal}`} title="Изменить" onClick={() => {
                      setSaved(""); setProblem("");
                      setForm({ isNew: false, goal: type.goal, note: type.note, description: type.description, details: type.details,
                        steps: type.steps, seoTitle: type.seo_title, metaDescription: type.meta_description, h1: type.h1,
                        capacity: type.capacity_text, maxParticipants: String(type.max_participants), image: type.image, secondImage: type.secondImage, price: type.price_rub ? String(type.price_rub) : "",
                        tags: type.tags, published: type.is_published, imagePath: type.image_path, file: null,
                        imageTitle: type.image_title ?? "", imageAuthor: type.image_author ?? "", imageYear: type.image_year ?? "",
                        secondImagePath: type.second_image_path, secondFile: null,
                        secondImageTitle: type.second_image_title ?? "", secondImageAuthor: type.second_image_author ?? "", secondImageYear: type.second_image_year ?? "" });
                    }}><Pencil aria-hidden="true" /></Button>
                    {isBuiltInType(type.goal) ? null : (
                      <AlertDialog>
                        <AlertDialogTrigger asChild><Button variant="ghost" size="icon" aria-label={`Удалить: ${type.goal}`} title="Удалить"><Trash2 aria-hidden="true" /></Button></AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Удалить мастер-класс?</AlertDialogTitle>
                            <AlertDialogDescription>«{type.goal}» исчезнет с сайта. Уже отправленные заявки сохранятся.</AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Оставить</AlertDialogCancel>
                            <AlertDialogAction onClick={() => remove.mutate(type.goal)}>Удалить</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )}
                  </div>
                </TableCell>
              </TableRow>
              );
            })}
            </TableBody>
          </Table>
          </div>
          ) : null}
        </>
      )}
    </section>
  );
}
