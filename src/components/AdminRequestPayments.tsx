import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { paymentKindLabel, paymentPlan, paymentStateLabel } from "@/lib/payment-plan";
import { siteUrl } from "@/lib/site-url";
import { notifyPaymentRecorded } from "@/lib/request-emails.functions";
import { formatWorkshopPrice } from "@/lib/workshop-pricing";

export const paymentSettingsQuery = {
  queryKey: ["admin-payment-settings"],
  queryFn: async () => {
    const { data, error } = await supabase.from("payment_settings")
      .select("yookassa_enabled, yookassa_shop_id, prepayment_timing, prepayment_percent").maybeSingle();
    if (error) throw error;
    return data;
  },
};

type Payment = { id: string; amount_rub: number; kind: string; method: string; status: string; paid_at: string | null; note: string };
type Props = {
  request: { id: string; status: string; estimated_price_rub: number | null; workshop_payments: Payment[] };
};

export function AdminRequestPayments({ request }: Props) {
  const queryClient = useQueryClient();
  const settings = useQuery(paymentSettingsQuery);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [price, setPrice] = useState("");
  const [problem, setProblem] = useState("");
  const [copied, setCopied] = useState(false);
  const paid = request.workshop_payments.filter((payment) => payment.status === "succeeded");
  const plan = paymentPlan({
    status: request.status,
    totalRub: request.estimated_price_rub,
    paidRub: paid.reduce((sum, payment) => sum + payment.amount_rub, 0),
    timing: settings.data?.prepayment_timing ?? "after_confirmation",
    prepaymentPercent: settings.data?.prepayment_percent ?? 50,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin-requests"] });
  const options = { onMutate: () => setProblem(""), onError: (error: Error) => setProblem(error.message), onSuccess: refresh };

  const sendPaymentEmail = useServerFn(notifyPaymentRecorded);
  const record = useMutation({
    mutationFn: async () => {
      const value = Number(amount);
      if (!Number.isInteger(value) || value <= 0) throw new Error("Укажите сумму целым числом рублей.");
      if (value > plan.remainingRub) throw new Error(`Сумма больше остатка: осталось оплатить ${formatWorkshopPrice(plan.remainingRub)}.`);
      const { data: created, error } = await supabase.from("workshop_payments").insert({
        request_id: request.id, amount_rub: value, kind: plan.paidRub < plan.prepaymentRub ? "prepayment" : "balance",
        method: "manual", status: "succeeded", paid_at: new Date().toISOString(), note: note.trim(),
      }).select("id").single();
      if (error || !created) throw new Error("Не удалось отметить оплату.");
      await sendPaymentEmail({ data: { paymentId: created.id } }).catch(() => undefined);
      setAmount("");
      setNote("");
    },
    ...options,
  });
  const removePayment = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.from("workshop_payments").delete().eq("id", id).select("id");
      if (error || data.length === 0) throw new Error("Не удалось убрать отметку об оплате.");
    },
    ...options,
  });
  const savePrice = useMutation({
    mutationFn: async () => {
      const value = Number(price);
      if (!Number.isInteger(value) || value <= 0 || value > 10_000_000) throw new Error("Укажите стоимость целым числом рублей.");
      if (value < plan.paidRub) throw new Error("Стоимость не может быть меньше уже оплаченной суммы.");
      const { error } = await supabase.from("workshop_requests").update({ estimated_price_rub: value }).eq("id", request.id);
      if (error) throw new Error("Не удалось изменить стоимость.");
      setPrice("");
    },
    ...options,
  });

  async function copyLink() {
    await navigator.clipboard.writeText(siteUrl(`/pay/${request.id}`));
    setCopied(true);
  }

  return (
    <div className="mt-5 border-t border-border pt-4 text-sm" data-testid="admin-request-payments">
      <div className="flex flex-wrap items-center gap-3">
        <Badge variant={plan.state === "paid" ? "default" : "outline"}>{paymentStateLabel(plan.state)}</Badge>
        {plan.totalRub > 0 ? (
          <span>
            Оплачено {formatWorkshopPrice(plan.paidRub)} из {formatWorkshopPrice(plan.totalRub)}
            {plan.remainingRub > 0 ? ` · осталось ${formatWorkshopPrice(plan.remainingRub)}` : ""}
          </span>
        ) : null}
        {plan.due ? (
          <span className="text-muted-foreground">
            {plan.waitingFor ? "После подтверждения: " : "К оплате сейчас: "}
            {paymentKindLabel(plan.due.kind).toLowerCase()} {formatWorkshopPrice(plan.due.amountRub)}
          </span>
        ) : null}
      </div>
      {paid.length ? (
        <ul className="mt-3 grid gap-1">
          {paid.map((payment) => (
            <li key={payment.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>
                {paymentKindLabel(payment.kind)} — {formatWorkshopPrice(payment.amount_rub)}
                {payment.paid_at ? `, ${new Date(payment.paid_at).toLocaleDateString("ru-RU")}` : ""}
                {payment.method === "manual" ? ", отмечено вручную" : ", ЮKassa"}
                {payment.note ? ` (${payment.note})` : ""}
              </span>
              {payment.method === "manual" ? (
                <Button variant="link" size="sm" className="h-auto p-0" disabled={removePayment.isPending}
                  onClick={() => removePayment.mutate(payment.id)}>Убрать отметку</Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      <details className="mt-3">
        <summary className="cursor-pointer text-muted-foreground">Отметить оплату, изменить стоимость, ссылка на оплату</summary>
        <div className="mt-4 grid gap-5 lg:grid-cols-2">
          <form className="grid gap-2" onSubmit={(event: FormEvent) => { event.preventDefault(); record.mutate(); }}>
            <Label htmlFor={`pay-amount-${request.id}`}>Получена оплата, ₽ (счёт, перевод, наличные)</Label>
            <Input id={`pay-amount-${request.id}`} inputMode="numeric" value={amount} placeholder={plan.due ? String(plan.due.amountRub) : ""}
              onChange={(event) => setAmount(event.target.value)} />
            <Label htmlFor={`pay-note-${request.id}`}>Примечание</Label>
            <Input id={`pay-note-${request.id}`} maxLength={200} value={note} placeholder="Например: по счёту № 12"
              onChange={(event) => setNote(event.target.value)} />
            <Button type="submit" variant="outline" size="sm" disabled={record.isPending || plan.remainingRub === 0}>Отметить оплату</Button>
          </form>
          <div className="grid content-start gap-4">
            <form className="grid gap-2" onSubmit={(event: FormEvent) => { event.preventDefault(); savePrice.mutate(); }}>
              <Label htmlFor={`pay-price-${request.id}`}>Итоговая стоимость заявки, ₽</Label>
              <Input id={`pay-price-${request.id}`} inputMode="numeric" value={price} placeholder={plan.totalRub ? String(plan.totalRub) : ""}
                onChange={(event) => setPrice(event.target.value)} />
              <Button type="submit" variant="outline" size="sm" disabled={savePrice.isPending}>Изменить стоимость</Button>
            </form>
            <div>
              <Button type="button" variant="outline" size="sm" onClick={() => void copyLink()}>Скопировать ссылку на оплату</Button>
              {copied ? <span role="status" className="ml-3">Ссылка скопирована.</span> : null}
              <p className="mt-2 text-muted-foreground">Отправьте её участнику без кабинета: по ссылке видно, сколько оплачено и сколько осталось.</p>
            </div>
          </div>
        </div>
        {problem ? <p role="alert" className="mt-3 text-destructive">{problem}</p> : null}
      </details>
    </div>
  );
}
