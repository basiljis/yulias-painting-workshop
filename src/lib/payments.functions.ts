import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";

import { loadPaymentSummary, startPayment } from "@/lib/payments.server";

const requestInput = z.object({ requestId: z.string().uuid() });

/** Сводка по оплате заявки для страницы оплаты: что оплачено и что осталось. */
export const getPaymentSummary = createServerFn({ method: "GET" })
  .inputValidator((data) => requestInput.parse(data))
  .handler(async ({ data }) => loadPaymentSummary(data.requestId));

/** Создаёт платёж ЮKassa на сумму, которую сейчас нужно внести, и возвращает адрес платёжной страницы. */
export const startRequestPayment = createServerFn({ method: "POST" })
  .inputValidator((data) => requestInput.parse(data))
  .handler(async ({ data }) => {
    const request = getRequest();
    const origin = request.headers.get("origin") ?? new URL(request.url).origin;
    return startPayment(data.requestId, `${origin}/pay/${data.requestId}`);
  });
