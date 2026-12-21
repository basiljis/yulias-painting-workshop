import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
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
import { supabase } from "@/integrations/supabase/client";
import { formatWorkshopPrice } from "@/lib/workshop-pricing";
import { isBuiltInType, workshopFilterGroups } from "@/lib/workshop-types";
import { workshopSlug } from "@/lib/workshop-slug";

const imageExtensions = new Map([["image/jpeg", "jpg"], ["image/png", "png"], ["image/webp", "webp"]]);

type TypeForm = {
  isNew: boolean; goal: string; note: string; description: string; details: string; steps: string; capacity: string;
  seoTitle: string; metaDescription: string; h1: string;
  price: string; tags: string[]; published: boolean; imagePath: string | null; file: File | null;
  imageTitle: string; imageAuthor: string; imageYear: string;
  secondImagePath: string | null; secondFile: File | null;
  secondImageTitle: string; secondImageAuthor: string; secondImageYear: string;
};

const emptyType: TypeForm = {
  isNew: true, goal: "", note: "", description: "", details: "", steps: "", capacity: "Рассчитано на 1–5 человек",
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
        .select("goal, note, description, details, steps, seo_title, meta_description, h1, capacity_text, price_rub, image_path, image_title, image_author, image_year, second_image_path, second_image_title, second_image_author, second_image_year, tags, is_published, sort_order")
        .order("sort_order").order("goal").limit(100);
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
        capacity_text: input.capacity.trim(), price_rub: price, image_path: imagePath, second_image_path: secondImagePath, tags: input.tags, is_published: input.published,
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
      </p>
      {saved ? <p role="status" className="mt-6 text-sm">{saved}</p> : null}
      {!form && problem ? <p role="alert" className="mt-6 text-sm text-destructive">{problem}</p> : null}
      {types.isPending ? <p role="status" className="mt-6 text-sm">Загружаем типы…</p> : null}
      {types.isError ? <p role="alert" className="mt-6 text-sm text-destructive">Не удалось загрузить типы мастер-классов.</p> : null}
      {form ? (
        <form className="mt-6 grid max-w-2xl gap-5 border border-border bg-card p-6" onSubmit={submit}
          aria-label={form.isNew ? "Новый мастер-класс" : `Изменить: ${form.goal}`}>
          <h3 className="font-display text-2xl">{form.isNew ? "Новый мастер-класс" : form.goal}</h3>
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
            <Input id="type-second-image" type="file" accept="image/jpeg,image/png,image/webp"
              onChange={(event) => setForm({ ...form, secondFile: event.target.files?.[0] ?? null })} />
            <div className="grid gap-2 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_6.5rem]">
              <Input aria-label="Название второй картины" maxLength={160} placeholder="Название картины" value={form.secondImageTitle} onChange={(event) => setForm({ ...form, secondImageTitle: event.target.value })} />
              <Input aria-label="Автор второй картины" maxLength={120} placeholder="Автор" value={form.secondImageAuthor} onChange={(event) => setForm({ ...form, secondImageAuthor: event.target.value })} />
              <Input aria-label="Год второй картины" maxLength={20} placeholder="Год" value={form.secondImageYear} onChange={(event) => setForm({ ...form, secondImageYear: event.target.value })} />
            </div>
            <p className="text-xs text-muted-foreground">Две фотографии можно переключать на странице мастер-класса.</p>
            {form.secondImagePath ? <Button type="button" variant="outline" onClick={() => setForm({ ...form, secondImagePath: null, secondFile: null, secondImageTitle: "", secondImageAuthor: "", secondImageYear: "" })}>Убрать вторую фотографию</Button> : null}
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
          <div className="grid gap-2">
            <Label htmlFor="type-capacity">На сколько человек рассчитано</Label>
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
          <ul className="mt-6 grid gap-4">
            {types.data?.map((type) => (
              <li key={type.goal} className="grid grid-cols-[5rem_minmax(0,1fr)] gap-5 border border-border bg-card p-5 sm:grid-cols-[6rem_minmax(0,1fr)]" data-testid="admin-type">
                <div className="h-20 w-20 bg-muted sm:h-24 sm:w-24">
                  {type.image ? <img src={type.image} alt={`Картина: ${type.goal}`} className="h-full w-full object-cover" /> : null}
                </div>
                <div className="min-w-0">
                  <h3 className="font-display text-2xl">{type.goal}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {type.capacity_text} · {type.price_rub ? `${formatWorkshopPrice(type.price_rub)} за участника` : "общая цена"}
                    {type.image_path ? "" : " · картина по умолчанию"}{type.is_published ? "" : " · скрыт"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">{type.tags.length ? type.tags.join(" · ") : "Без отметок для фильтров"}</p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <Button variant="outline" size="sm" aria-label={`Изменить: ${type.goal}`} onClick={() => {
                      setSaved(""); setProblem("");
                      setForm({ isNew: false, goal: type.goal, note: type.note, description: type.description, details: type.details,
                        steps: type.steps, seoTitle: type.seo_title, metaDescription: type.meta_description, h1: type.h1,
                        capacity: type.capacity_text, price: type.price_rub ? String(type.price_rub) : "",
                        tags: type.tags, published: type.is_published, imagePath: type.image_path, file: null,
                        imageTitle: type.image_title ?? "", imageAuthor: type.image_author ?? "", imageYear: type.image_year ?? "",
                        secondImagePath: type.second_image_path, secondFile: null,
                        secondImageTitle: type.second_image_title ?? "", secondImageAuthor: type.second_image_author ?? "", secondImageYear: type.second_image_year ?? "" });
                    }}>Изменить</Button>
                    {isBuiltInType(type.goal) ? null : (
                      <AlertDialog>
                        <AlertDialogTrigger asChild><Button variant="outline" size="sm">Удалить</Button></AlertDialogTrigger>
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
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
