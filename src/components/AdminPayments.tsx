import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { paymentSettingsQuery } from "@/components/AdminRequestPayments";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { supabase } from "@/integrations/supabase/client";
import { getYookassaKeyStatus } from "@/lib/payment-settings.functions";
import { siteUrl } from "@/lib/site-url";

export function AdminPayments() {
  const queryClient = useQueryClient();
  const fetchKeyStatus = useServerFn(getYookassaKeyStatus);
  const [form, setForm] = useState({ enabled: false, shopId: "", timing: "after_confirmation", percent: "50" });
  const [problem, setProblem] = useState("");
  // Адрес всегда на основном домене: ЮKassa должна слать уведомления на сам сайт, а не на предпросмотр.
  const webhookUrl = siteUrl("/api/public/yookassa-webhook");
  const current = useQuery(paymentSettingsQuery);
  const keyStatus = useQuery({ queryKey: ["admin-yookassa-key"], queryFn: () => fetchKeyStatus() });
  useEffect(() => {
    if (current.data) setForm({
      enabled: current.data.yookassa_enabled, shopId: current.data.yookassa_shop_id,
      timing: current.data.prepayment_timing, percent: String(current.data.prepayment_percent),
    });
  }, [current.data]);
  const save = useMutation({
    mutationFn: async () => {
      const shopId = form.shopId.trim();
      if (!/^[0-9]{0,20}$/.test(shopId)) throw new Error("Номер магазина (shopId) состоит только из цифр.");
      if (form.enabled && !shopId) throw new Error("Чтобы включить оплату, укажите номер магазина (shopId).");
      const percent = Number(form.percent);
      if (!Number.isInteger(percent) || percent < 1 || percent > 100) throw new Error("Размер предоплаты — целое число от 1 до 100 процентов.");
      const { data, error } = await supabase.from("payment_settings")
        .update({ yookassa_enabled: form.enabled, yookassa_shop_id: shopId, prepayment_timing: form.timing, prepayment_percent: percent })
        .eq("id", true).select("id");
      if (error || data.length === 0) throw new Error("Не удалось сохранить настройки.");
    },
    onMutate: () => setProblem(""),
    onError: (error) => setProblem(error.message),
    onSuccess: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin-payment-settings"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-requests"] }),
    ]),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <section aria-labelledby="admin-payments-title" className="max-w-xl">
      <h2 id="admin-payments-title" className="font-display text-3xl">Оплата</h2>
      <p className="account-section-description">
        Когда участник вносит предоплату, её размер и данные магазина ЮKassa. Остаток участник доплачивает после подтверждения записи;
        оплаченные суммы видны в каждой заявке.
      </p>
      {keyStatus.data && !keyStatus.data.secretKeySet ? (
        <p role="note" className="mt-4 border border-border bg-muted p-4 text-sm">
          Секретный ключ ЮKassa не задан, поэтому картой на сайте пока оплатить нельзя. Оплату по счёту или переводу можно отмечать в заявках вручную.
        </p>
      ) : null}
      <form className="mt-6 grid gap-5 border border-border bg-card p-6" onSubmit={submit}>
        <fieldset className="grid gap-3">
          <legend className="mb-3 text-sm font-medium">Когда брать предоплату</legend>
          <RadioGroup value={form.timing} onValueChange={(timing) => setForm({ ...form, timing })}>
            <div className="flex items-center gap-3">
              <RadioGroupItem id="timing-booking" value="on_booking" />
              <Label htmlFor="timing-booking">Сразу при записи</Label>
            </div>
            <div className="flex items-center gap-3">
              <RadioGroupItem id="timing-confirmation" value="after_confirmation" />
              <Label htmlFor="timing-confirmation">После подтверждения записи</Label>
            </div>
          </RadioGroup>
        </fieldset>
        <div className="grid gap-2">
          <Label htmlFor="prepayment-percent">Размер предоплаты, % от стоимости</Label>
          <Input id="prepayment-percent" inputMode="numeric" maxLength={3} value={form.percent}
            onChange={(event) => setForm({ ...form, percent: event.target.value })} />
        </div>
        <div className="flex items-center gap-3">
          <Switch id="yookassa-enabled" checked={form.enabled} onCheckedChange={(enabled) => setForm({ ...form, enabled })} />
          <Label htmlFor="yookassa-enabled">Принимать оплату через ЮKassa</Label>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="yookassa-shop">Номер магазина (shopId)</Label>
          <Input id="yookassa-shop" inputMode="numeric" maxLength={20} value={form.shopId}
            onChange={(event) => setForm({ ...form, shopId: event.target.value })} />
        </div>
        <div className="grid gap-1 text-sm">
          <span className="font-medium">Секретный ключ</span>
          <span className="text-muted-foreground" data-testid="yookassa-key-status">
            {keyStatus.isPending ? "Проверяем…" : keyStatus.isError ? "Не удалось проверить." : keyStatus.data.secretKeySet ? "Задан." : "Не задан."}
            {" "}Ключ хранится в защищённом хранилище проекта, а не в панели: так его не увидит никто, кроме сервера.
          </span>
        </div>
        <div className="grid gap-1 text-sm">
          <span className="font-medium">Адрес для уведомлений ЮKassa</span>
          <span className="break-all text-muted-foreground">
            {webhookUrl} — укажите его в кабинете ЮKassa («Интеграция» → «HTTP-уведомления») и отметьте события payment.succeeded и payment.canceled.
          </span>
        </div>
        <div className="grid gap-1 text-sm">
          <span className="font-medium">Данные для кассового чека</span>
          <span className="text-muted-foreground">
            При онлайн-оплате сайт передаёт название мастер-класса, сумму, контакт покупателя, УСН «Доходы» и ставку «Без НДС».
            Чтобы ЮKassa зарегистрировала чек, в кабинете боевого магазина должны быть включены «Чеки от ЮKassa» или подключена ваша онлайн-касса.
          </span>
        </div>
        {current.isError ? <p role="alert" className="text-sm text-destructive">Не удалось загрузить настройки.</p> : null}
        {problem ? <p role="alert" className="text-sm text-destructive">{problem}</p> : null}
        {save.isSuccess ? <p role="status" className="text-sm">Настройки сохранены.</p> : null}
        <Button type="submit" disabled={save.isPending || current.isPending}>{save.isPending ? "Сохраняем…" : "Сохранить настройки"}</Button>
      </form>
    </section>
  );
}
