import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Banknote, Bell, CalendarCheck, Inbox, MessageSquare, Send, UserPlus, type LucideIcon } from "lucide-react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAuthUser } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

const icons: Record<string, LucideIcon> = {
  request_new: Inbox, request_status: CalendarCheck, request_price: Banknote, payment: Banknote,
  message: MessageSquare, user_new: UserPlus, telegram_tip: Send, telegram_linked: Send,
};

const timeFormat = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Колокольчик кабинета: события создаёт база, здесь они только читаются и отмечаются прочитанными. */
export function NotificationBell() {
  const user = useAuthUser();
  const userId = user?.id ?? "";
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const key = ["notifications", userId];
  const list = useQuery({
    queryKey: key,
    enabled: Boolean(userId),
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("notifications")
        .select("id, kind, title, body, area, section, read_at, created_at")
        .eq("user_id", userId).order("created_at", { ascending: false }).limit(30);
      if (error) throw error;
      return data;
    },
  });
  const markRead = useMutation({
    mutationFn: async (id: string | null) => {
      const query = supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", userId).is("read_at", null);
      const { error } = id ? await query.eq("id", id) : await query;
      if (error) throw error;
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: key }),
  });
  if (!userId) return null;
  const items = list.data ?? [];
  const unread = items.filter((item) => !item.read_at).length;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className="notification-bell"
          aria-label={unread ? `Уведомления, непрочитанных: ${unread}` : "Уведомления"}>
          <Bell aria-hidden="true" />
          {unread ? <span className="notification-bell-count" aria-hidden="true">{unread > 9 ? "9+" : unread}</span> : null}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="notification-panel">
        <div className="notification-panel-head">
          <strong>Уведомления</strong>
          {unread ? (
            <button type="button" onClick={() => markRead.mutate(null)} disabled={markRead.isPending}>Прочитать все</button>
          ) : null}
        </div>
        {list.isError ? <p role="alert" className="notification-empty">Не удалось загрузить уведомления.</p> : null}
        {!list.isError && items.length === 0 ? (
          <p className="notification-empty">{list.isPending ? "Загружаем…" : "Пока нет уведомлений."}</p>
        ) : null}
        <ul className="notification-list">
          {items.map((item) => {
            const Icon = icons[item.kind] ?? Bell;
            const content = (
              <>
                <Icon aria-hidden="true" />
                <span className="notification-item-text">
                  <strong>{item.title}</strong>
                  {item.body ? <span>{item.body}</span> : null}
                  {item.kind === "telegram_tip" ? <em>Подключить в настройках →</em> : null}
                  <time dateTime={item.created_at}>{timeFormat.format(new Date(item.created_at))}</time>
                </span>
              </>
            );
            const onClick = () => {
              if (!item.read_at) markRead.mutate(item.id);
              setOpen(false);
            };
            return (
              <li key={item.id} data-unread={item.read_at ? undefined : ""}>
                {item.area === "admin" ? (
                  <Link to="/admin" search={{ section: item.section }} onClick={onClick} className="notification-item">{content}</Link>
                ) : (
                  <Link to="/account" search={{ section: item.section }} onClick={onClick} className="notification-item">{content}</Link>
                )}
              </li>
            );
          })}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
