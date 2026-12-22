import { z } from "zod";

import type { WorkshopReceipt } from "@/lib/yookassa-receipt";

const paymentSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["pending", "waiting_for_capture", "succeeded", "canceled"]),
  amount: z.object({ value: z.string(), currency: z.string() }),
  confirmation: z.object({ confirmation_url: z.string().url().optional() }).optional(),
  receipt_registration: z.enum(["pending", "succeeded", "canceled"]).nullable().optional(),
});

export type YookassaPayment = z.infer<typeof paymentSchema>;
export type YookassaCredentials = { shopId: string; secretKey: string };

const api = "https://api.yookassa.ru/v3/payments";

function authorization({ shopId, secretKey }: YookassaCredentials) {
  return `Basic ${btoa(`${shopId}:${secretKey}`)}`;
}

/** Сумма в формате ЮKassa: рубли с двумя знаками после точки. */
export function yookassaAmount(amountRub: number) {
  return { value: `${amountRub}.00`, currency: "RUB" };
}

export async function createYookassaPayment(credentials: YookassaCredentials, input: {
  idempotenceKey: string; amountRub: number; description: string; returnUrl: string; receipt: WorkshopReceipt;
}): Promise<YookassaPayment | null> {
  const response = await fetch(api, {
    method: "POST",
    headers: {
      Authorization: authorization(credentials),
      "Idempotence-Key": input.idempotenceKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: yookassaAmount(input.amountRub),
      capture: true,
      confirmation: { type: "redirect", return_url: input.returnUrl },
      description: input.description.slice(0, 128),
      metadata: { payment_id: input.idempotenceKey },
      receipt: input.receipt,
    }),
  });
  if (!response.ok) {
    console.error("YooKassa create payment failed", response.status, await response.text());
    return null;
  }
  const parsed = paymentSchema.safeParse(await response.json());
  return parsed.success ? parsed.data : null;
}

export async function fetchYookassaPayment(credentials: YookassaCredentials, id: string): Promise<YookassaPayment | null> {
  const response = await fetch(`${api}/${encodeURIComponent(id)}`, { headers: { Authorization: authorization(credentials) } });
  if (!response.ok) return null;
  const parsed = paymentSchema.safeParse(await response.json());
  return parsed.success ? parsed.data : null;
}
