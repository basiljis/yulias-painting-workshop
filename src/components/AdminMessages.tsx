import { useQuery } from "@tanstack/react-query";

import { ListFilters } from "@/components/ListFilters";
import { useAdminListFilters } from "@/hooks/use-admin-list-filters";
import { supabase } from "@/integrations/supabase/client";
import { matchesText } from "@/lib/list-filters";

export function AdminMessages() {
  const messages = useQuery({
    queryKey: ["admin-contact-messages"],
    queryFn: async () => {
      const { data, error } = await supabase.from("contact_messages")
        .select("id, created_at, name, contact, message")
        .order("created_at", { ascending: false }).order("id").limit(200);
      if (error) throw error;
      return data;
    },
  });

  const filters = useAdminListFilters();
  const all = messages.data ?? [];
  const shown = all.filter((message) => matchesText([message.name, message.contact, message.message], filters.q));

  return (
    <section aria-label="Сообщения">
      <p className="text-sm text-muted-foreground">Показаны последние 200 сообщений, новые сверху.</p>
      <ListFilters label="Поиск по сообщениям" placeholder="Имя, контакт или текст" query={filters.q} onQuery={(value) => filters.set("q", value)}
        shown={shown.length} total={all.length} onReset={filters.reset} />
      {all.length > 0 && shown.length === 0 ? <p className="mt-6 text-sm">По такому запросу сообщений нет.</p> : null}
      {messages.isPending ? <p role="status" className="mt-6 text-sm">Загружаем сообщения…</p> : null}
      {messages.isError ? <p role="alert" className="mt-6 text-sm text-destructive">Не удалось загрузить сообщения.</p> : null}
      {messages.data?.length === 0 ? <p className="mt-6 text-sm">Сообщений пока нет.</p> : null}
      <ul className="mt-6 grid gap-4">
        {shown.map((message) => (
          <li key={message.id} className="border border-border bg-card p-6" data-testid="admin-message">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <h3 className="font-display text-2xl">{message.name}</h3>
                <p className="break-words text-sm text-muted-foreground">{message.contact}</p>
              </div>
              <time className="text-sm text-muted-foreground" dateTime={message.created_at}>
                {new Date(message.created_at).toLocaleString("ru-RU")}
              </time>
            </div>
            <p className="mt-5 whitespace-pre-wrap break-words text-sm leading-7">{message.message}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
