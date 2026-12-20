import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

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

  return (
    <section aria-label="Сообщения">
      <p className="text-sm text-muted-foreground">Показаны последние 200 сообщений, новые сверху.</p>
      {messages.isPending ? <p role="status" className="mt-6 text-sm">Загружаем сообщения…</p> : null}
      {messages.isError ? <p role="alert" className="mt-6 text-sm text-destructive">Не удалось загрузить сообщения.</p> : null}
      {messages.data?.length === 0 ? <p className="mt-6 text-sm">Сообщений пока нет.</p> : null}
      <ul className="mt-6 grid gap-4">
        {messages.data?.map((message) => (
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
