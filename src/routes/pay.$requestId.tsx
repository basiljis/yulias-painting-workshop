import { queryOptions, useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, notFound, type ErrorComponentProps } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { LegalPage } from "@/components/LegalPage";
import { paymentKindLabel, paymentStateLabel } from "@/lib/payment-plan";
import { getPaymentSummary, startRequestPayment } from "@/lib/payments.functions";
import { formatWorkshopPrice } from "@/lib/workshop-pricing";

const summaryOptions = (requestId: string) => queryOptions({
  queryKey: ["payment-summary", requestId],
  queryFn: async () => {
    const summary = await getPaymentSummary({ data: { requestId } });
    if (!summary) throw notFound();
    return summary;
  },
  staleTime: 0,
});

const isUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

export const Route = createFileRoute("/pay/$requestId")({
  staticData: { sitemap: false },
  loader: ({ context, params }) => {
    if (!isUuid(params.requestId)) throw notFound();
    return context.queryClient.ensureQueryData(summaryOptions(params.requestId));
  },
  head: () => ({
    meta: [
      { title: "Оплата мастер-класса — Мастерская Юлии Просецкой" },
      { name: "description", content: "Оплата предоплаты и остатка за мастер-класс Юлии Просецкой." },
      { property: "og:title", content: "Оплата мастер-класса — Мастерская Юлии Просецкой" },
      { property: "og:description", content: "Оплата предоплаты и остатка за мастер-класс." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PayPage,
  notFoundComponent: () => (
    <LegalPage kicker="Оплата" title="Заявка не найдена">
      <p>Проверьте ссылку или откройте оплату из <Link to="/account">личного кабинета</Link>.</p>
    </LegalPage>
  ),
  errorComponent: ({ error }: ErrorComponentProps) => (
    <LegalPage kicker="Оплата" title="Не удалось открыть оплату">
      <p>{error instanceof Error && error.message ? "Попробуйте обновить страницу чуть позже." : "Попробуйте обновить страницу."}</p>
    </LegalPage>
  ),
});

function PayPage() {
  const { requestId } = Route.useParams();
  const { data: summary } = useSuspenseQuery(summaryOptions(requestId));
  const start = useServerFn(startRequestPayment);
  const [problem, setProblem] = useState("");
  const pay = useMutation({
    mutationFn: () => start({ data: { requestId } }),
    onMutate: () => setProblem(""),
    onSuccess: (result) => {
      if (result.ok) window.location.assign(result.url);
      else setProblem(result.message);
    },
    onError: () => setProblem("Не удалось начать оплату. Попробуйте ещё раз."),
  });
  const { plan } = summary;

  return (
    <LegalPage kicker="Оплата" title={summary.title}>
      <p data-testid="payment-state"><strong>{paymentStateLabel(plan.state)}</strong></p>
      {plan.state !== "no_price" ? (
        <dl className="payment-summary">
          <div><dt>Стоимость</dt><dd>{formatWorkshopPrice(plan.totalRub)}</dd></div>
          <div><dt>Оплачено</dt><dd data-testid="payment-paid">{formatWorkshopPrice(plan.paidRub)}</dd></div>
          <div><dt>Осталось оплатить</dt><dd data-testid="payment-remaining">{formatWorkshopPrice(plan.remainingRub)}</dd></div>
        </dl>
      ) : <p>Юлия согласует с вами стоимость, после этого здесь появится сумма к оплате.</p>}

      {plan.due ? (
        <section className="payment-due" aria-labelledby="payment-due-title">
          <h2 id="payment-due-title">{paymentKindLabel(plan.due.kind)}: {formatWorkshopPrice(plan.due.amountRub)}</h2>
          {plan.waitingFor ? (
            <p role="note">Оплата станет доступна после того, как Юлия подтвердит запись. Мы свяжемся с вами по указанному контакту.</p>
          ) : summary.onlineAvailable ? (
            <>
              <button type="button" className="primary-action" disabled={pay.isPending || pay.data?.ok === true} onClick={() => pay.mutate()}>
                {pay.isPending || pay.data?.ok ? "Открываем оплату…" : `Оплатить ${formatWorkshopPrice(plan.due.amountRub)}`}
              </button>
              <p className="payment-hint">Оплата банковской картой через ЮKassa. По <Link to="/rules">правилам посещения</Link> внесённая предоплата при отмене не возвращается.</p>
            </>
          ) : (
            <p role="note">Онлайн-оплата сейчас недоступна. Оплатить можно по счёту или переводом — см. <Link to="/contacts">«Контакты и реквизиты»</Link>.</p>
          )}
          {problem ? <p role="alert" className="payment-problem">{problem}</p> : null}
        </section>
      ) : null}

      {summary.payments.length ? (
        <>
          <h2>Внесённые платежи</h2>
          <ul>
            {summary.payments.map((payment) => (
              <li key={payment.id}>
                {paymentKindLabel(payment.kind)} — {formatWorkshopPrice(payment.amountRub)}
                {payment.paidAt ? `, ${new Date(payment.paidAt).toLocaleDateString("ru-RU", { timeZone: "Europe/Moscow" })}` : ""}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <p><Link to="/payment">Все способы оплаты и условия возврата</Link></p>
    </LegalPage>
  );
}
