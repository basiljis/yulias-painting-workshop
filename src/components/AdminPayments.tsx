import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { getYookassaKeyStatus } from "@/lib/payment-settings.functions";

export function AdminPayments() {
  const queryClient = useQueryClient();
  const fetchKeyStatus = useServerFn(getYookassaKeyStatus);
  const [form, setForm] = useState({ enabled: false, shopId: "" });
  const [problem, setProblem] = useState("");
  const current = useQuery({
    queryKey: ["admin-payment-settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("payment_settings").select("yookassa_enabled, yookassa_shop_id").maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const keyStatus = useQuery({ queryKey: ["admin-yookassa-key"], queryFn: () => fetchKeyStatus() });
  useEffect(() => {
    if (current.data) setForm({ enabled: current.data.yookassa_enabled, shopId: current.data.yookassa_shop_id });
  }, [current.data]);
  const save = useMutation({
    mutationFn: async () => {
      const shopId = form.shopId.trim();
      if (!/^[0-9]{0,20}$/.test(shopId)) throw new Error("Номер магазина (shopId) состоит только из цифр.");
      if (form.enabled && !shopId) throw new Error("Чтобы включить оплату, укажите номер магазина (shopId).");
      const { data, error } = await supabase.from("payment_settings")
        .update({ yookassa_enabled: form.enabled, yookassa_shop_id: shopId }).eq("id", true).select("id");
      if (error || data.length === 0) throw new Error("Не удалось сохранить настройки.");
    },
    onMutate: () => setProblem(""),
    onError: (error) => setProblem(error.message),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-payment-settings"] }),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <section aria-labelledby="admin-payments-title" className="max-w-xl">
      <h2 id="admin-payments-title" className="font-display text-3xl">ЮKassa</h2>
      <p className="account-section-description">
        Данные магазина ЮKassa для приёма оплаты на сайте. Номер магазина (shopId) указан в личном кабинете ЮKassa в разделе «Настройки».
      </p>
      <p role="note" className="mt-4 border border-border bg-muted p-4 text-sm">
        Сейчас здесь только сохраняются настройки: сама оплата на сайте ещё не подключена, посетители платить картой пока не могут.
      </p>
      <form className="mt-6 grid gap-5 border border-border bg-card p-6" onSubmit={submit}>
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
        {current.isError ? <p role="alert" className="text-sm text-destructive">Не удалось загрузить настройки.</p> : null}
        {problem ? <p role="alert" className="text-sm text-destructive">{problem}</p> : null}
        {save.isSuccess ? <p role="status" className="text-sm">Настройки сохранены.</p> : null}
        <Button type="submit" disabled={save.isPending || current.isPending}>{save.isPending ? "Сохраняем…" : "Сохранить настройки"}</Button>
      </form>
    </section>
  );
}
