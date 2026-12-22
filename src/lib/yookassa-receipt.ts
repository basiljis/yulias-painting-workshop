import { isTelegramEmail } from "@/lib/telegram-auth";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Коды 54-ФЗ из справочника ЮKassa: УСН «Доходы» и «Без НДС». */
export const workshopTaxSystemCode = 2;
export const workshopVatCode = 1;

export type WorkshopReceipt = {
  customer: { full_name?: string; email?: string; phone?: string };
  tax_system_code: number;
  items: Array<{
    description: string;
    quantity: number;
    amount: { value: string; currency: "RUB" };
    vat_code: number;
    payment_mode: "full_prepayment" | "full_payment";
    payment_subject: "service";
  }>;
  internet: "true";
};

function normalizedPhone(value: string) {
  let digits = value.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("8")) digits = `7${digits.slice(1)}`;
  if (digits.length === 10) digits = `7${digits}`;
  return digits.length === 11 && digits.startsWith("7") ? digits : null;
}

/** Почта аккаунта важнее контакта из формы; служебный адрес Telegram-кабинета не используем. */
export function receiptCustomer(input: { name: string; accountEmail?: string | null; contact: string }) {
  const accountEmail = input.accountEmail?.trim() ?? "";
  const contact = input.contact.trim();
  const email = [accountEmail, contact].find((value) => emailPattern.test(value) && !isTelegramEmail(value));
  const phone = email ? null : normalizedPhone(contact);
  if (!email && !phone) throw new Error("Для кассового чека укажите в заявке действующий email или телефон.");
  return {
    ...(input.name.trim() ? { full_name: input.name.trim().slice(0, 128) } : {}),
    ...(email ? { email } : { phone: phone! }),
  };
}

/** Один платёж — одна позиция за мастер-класс на фактически вносимую сумму. */
export function buildWorkshopReceipt(input: {
  name: string;
  accountEmail?: string | null;
  contact: string;
  description: string;
  amountRub: number;
  kind: "prepayment" | "balance";
}): WorkshopReceipt {
  if (!Number.isSafeInteger(input.amountRub) || input.amountRub <= 0) throw new Error("Некорректная сумма для чека.");
  const description = input.description.trim();
  if (!description) throw new Error("Для чека нужно название мастер-класса.");
  return {
    customer: receiptCustomer(input),
    tax_system_code: workshopTaxSystemCode,
    items: [{
      description: description.slice(0, 128),
      quantity: 1,
      amount: { value: `${input.amountRub}.00`, currency: "RUB" },
      vat_code: workshopVatCode,
      payment_mode: input.kind === "prepayment" ? "full_prepayment" : "full_payment",
      payment_subject: "service",
    }],
    internet: "true",
  };
}
