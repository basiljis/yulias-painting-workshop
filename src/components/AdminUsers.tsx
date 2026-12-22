import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Download, UserPlus } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ListFilters } from "@/components/ListFilters";
import { useAdminListFilters } from "@/hooks/use-admin-list-filters";
import { matchesText } from "@/lib/list-filters";
import { addUser, changeUserAdmin, getAdminUsers } from "@/lib/admin-users.functions";
import { userExportHeader, userExportRow, type AdminUser } from "@/lib/admin-users-schema";

const emptyForm = { name: "", email: "", contact: "", password: "", isAdmin: false };

function formatDay(value: string | null) {
  return value ? new Date(value).toLocaleDateString("ru-RU") : "—";
}

async function downloadUsers(users: AdminUser[]) {
  const { default: writeExcelFile } = await import("write-excel-file/browser");
  const header = userExportHeader.map((value) => ({ value, fontWeight: "bold" as const }));
  const blob = await writeExcelFile([header, ...users.map(userExportRow)], {
    sheet: "Пользователи",
    columns: [{ width: 28 }, { width: 32 }, { width: 24 }, { width: 16 }, { width: 20 }, { width: 16 }, { width: 16 }, { width: 10 }, { width: 20 }],
  }).toBlob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `polzovateli-${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function AdminUsers({ currentUserId }: { currentUserId: string }) {
  const queryClient = useQueryClient();
  const loadUsers = useServerFn(getAdminUsers);
  const createUser = useServerFn(addUser);
  const setAdmin = useServerFn(changeUserAdmin);
  const [form, setForm] = useState(emptyForm);
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [problem, setProblem] = useState("");

  const users = useQuery({ queryKey: ["admin-users"], queryFn: () => loadUsers() });

  const create = useMutation({
    mutationFn: () => createUser({ data: form }),
    onSuccess: async (result) => {
      if (!result.ok) { setProblem(result.message); return; }
      setProblem("");
      setNotice(result.emailSent
        ? "Пользователь добавлен. Письмо со ссылкой для пароля отправлено."
        : "Пользователь добавлен, но письмо отправить не удалось. Передайте пароль лично или попросите выбрать «Забыли пароль?» на странице входа.");
      setForm(emptyForm);
      setFormOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (error) => setProblem(error instanceof Error ? error.message : "Не удалось добавить пользователя."),
  });

  const role = useMutation({
    mutationFn: (input: { userId: string; isAdmin: boolean }) => setAdmin({ data: input }),
    onSuccess: async (result) => {
      setNotice("");
      setProblem(result.ok ? "" : result.message);
      await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: () => setProblem("Не удалось изменить роль."),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    setNotice("");
    setProblem("");
    create.mutate();
  }

  const list = users.data ?? [];
  const filters = useAdminListFilters();
  const shown = list.filter((user) => (filters.f === "admin" ? user.isAdmin : filters.f === "member" ? !user.isAdmin
    : filters.f === "telegram" ? Boolean(user.telegram) : filters.f === "unconfirmed" ? !user.confirmed : true)
    && matchesText([user.name, user.email, user.contact, user.telegram], filters.q));

  return (
    <section aria-label="Пользователи">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {users.data ? `Всего пользователей: ${list.length}` : "Все, у кого есть личный кабинет."}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" disabled={list.length === 0} onClick={() => void downloadUsers(list)}>
            <Download aria-hidden="true" />Выгрузить в Excel
          </Button>
          <Button type="button" size="sm" onClick={() => { setFormOpen((open) => !open); setProblem(""); }}>
            <UserPlus aria-hidden="true" />Добавить пользователя
          </Button>
        </div>
      </div>

      {notice ? <p role="status" className="mt-4 text-sm">{notice}</p> : null}
      {problem ? <p role="alert" className="mt-4 text-sm text-destructive">{problem}</p> : null}

      {formOpen ? (
        <form onSubmit={submit} className="account-panel grid gap-4" aria-label="Новый пользователь">
          <div className="grid gap-2">
            <Label htmlFor="new-user-name">Имя</Label>
            <Input id="new-user-name" required maxLength={120} value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="new-user-email">Почта</Label>
            <Input id="new-user-email" type="email" required maxLength={254} value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="new-user-contact">Телефон или мессенджер</Label>
            <Input id="new-user-contact" maxLength={200} value={form.contact}
              onChange={(event) => setForm({ ...form, contact: event.target.value })} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="new-user-password">Пароль</Label>
            <Input id="new-user-password" type="text" autoComplete="off" minLength={8} maxLength={72} value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })} />
            <p className="text-xs text-muted-foreground">Можно оставить пустым: человек получит письмо со ссылкой и придумает пароль сам.</p>
          </div>
          <div className="flex items-center gap-3">
            <Switch id="new-user-admin" checked={form.isAdmin} onCheckedChange={(isAdmin) => setForm({ ...form, isAdmin })} />
            <Label htmlFor="new-user-admin">Сделать администратором</Label>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={create.isPending}>{create.isPending ? "Добавляем…" : "Добавить"}</Button>
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>Отмена</Button>
          </div>
        </form>
      ) : null}

      <ListFilters label="Поиск по пользователям" placeholder="Имя, почта, контакт или Telegram" query={filters.q} onQuery={(value) => filters.set("q", value)}
        select={{ label: "Фильтр по пользователям", all: "Все пользователи", value: filters.f, onChange: (value) => filters.set("f", value), options: [
          { value: "admin", label: "Администраторы" }, { value: "member", label: "Участники" },
          { value: "telegram", label: "С привязанным Telegram" }, { value: "unconfirmed", label: "Почта не подтверждена" },
        ] }}
        shown={shown.length} total={list.length} onReset={filters.reset} />
      {list.length > 0 && shown.length === 0 ? <p className="mt-6 text-sm">Под выбранные фильтры пользователей нет.</p> : null}
      {users.isPending ? <p role="status" className="mt-6 text-sm">Загружаем пользователей…</p> : null}
      {users.isError ? <p role="alert" className="mt-6 text-sm text-destructive">Не удалось загрузить пользователей.</p> : null}

      <ul className="mt-6 grid gap-4">
        {shown.map((user) => (
          <li key={user.id} className="border border-border bg-card p-6" data-testid="admin-user">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
              <div className="min-w-0">
                <h3 className="font-display text-2xl break-words">{user.name || "Без имени"}</h3>
                <p className="break-words text-sm text-muted-foreground">{user.email || "Вход через Telegram"}{user.telegram ? ` · Telegram ${user.telegram}` : ""}</p>
                {user.contact && user.contact !== user.email
                  ? <p className="break-words text-sm text-muted-foreground">{user.contact}</p> : null}
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                {user.isAdmin ? <Badge>Администратор</Badge> : <Badge variant="outline">Участник</Badge>}
                {user.confirmed ? null : <Badge variant="outline">Почта не подтверждена</Badge>}
              </div>
            </div>
            <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-sm text-muted-foreground">
              <div><dt className="inline">Регистрация: </dt><dd className="inline text-foreground">{formatDay(user.createdAt)}</dd></div>
              <div><dt className="inline">Последний вход: </dt><dd className="inline text-foreground">{formatDay(user.lastSignInAt)}</dd></div>
              <div><dt className="inline">Заявок: </dt><dd className="inline text-foreground">{user.requestCount}</dd></div>
            </dl>
            <div className="mt-4 flex items-center gap-3">
              <Switch id={`admin-${user.id}`} checked={user.isAdmin}
                disabled={role.isPending || (user.id === currentUserId && user.isAdmin)}
                onCheckedChange={(isAdmin) => role.mutate({ userId: user.id, isAdmin })} />
              <Label htmlFor={`admin-${user.id}`}>
                {user.id === currentUserId ? "Администратор (это вы)" : "Администратор"}
              </Label>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
