import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { Send } from "lucide-react";

import { Button } from "@/components/ui/button";
import { activateTelegram, getTelegramSetup } from "@/lib/telegram-auth.functions";

export function AdminTelegram() {
  const queryClient = useQueryClient();
  const load = useServerFn(getTelegramSetup);
  const activate = useServerFn(activateTelegram);
  const setup = useQuery({ queryKey: ["admin-telegram"], queryFn: () => load() });
  const activation = useMutation({ mutationFn: () => activate(), onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-telegram"] }) });
  return (
    <section aria-labelledby="telegram-admin-title">
      <h2 id="telegram-admin-title" className="font-display text-3xl">Telegram: вход и уведомления</h2>
      <p className="mt-3 max-w-xl text-sm leading-7 text-muted-foreground">
        Участники могут зарегистрироваться и войти через бота, а затем получать сообщения о заявках, подтверждении записи и оплате.
        Администраторам приходят новые регистрации, заявки, сообщения, отмены участников и онлайн-оплаты.
      </p>
      {setup.isPending ? <p role="status" className="mt-6 text-sm">Проверяем бота…</p> : null}
      {setup.isError ? <p role="alert" className="mt-6 text-sm text-destructive">Не удалось проверить подключение.</p> : null}
      {setup.data ? (
        <div className="account-panel grid gap-4 text-sm">
          <p><strong>Бот:</strong> {setup.data.username ? `@${setup.data.username}` : setup.data.enabled ? "Не удалось связаться" : "Не подключён"}</p>
          <p><strong>Приём сообщений:</strong> {setup.data.webhookUrl || "Не активирован"}</p>
          <p className="leading-7 text-muted-foreground">После размещения новой версии на основном сайте нажмите кнопку ниже. Затем привяжите Telegram в личном кабинете — так сайт поймёт, куда присылать ваши уведомления.</p>
          <Button className="justify-self-start" disabled={!setup.data.enabled || activation.isPending} onClick={() => activation.mutate()}>
            <Send aria-hidden="true" />{activation.isPending ? "Подключаем…" : "Активировать Telegram"}
          </Button>
          {activation.data ? <p role={activation.data.ok ? "status" : "alert"}>{activation.data.message}</p> : null}
          {activation.isError ? <p role="alert">Не удалось активировать. Попробуйте позже.</p> : null}
          <Link to="/account" search={{ section: "settings" }} className="text-primary underline underline-offset-4">Привязать мой Telegram в кабинете</Link>
        </div>
      ) : null}
    </section>
  );
}
