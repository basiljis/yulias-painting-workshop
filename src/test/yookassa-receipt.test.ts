import { describe, expect, it } from "vitest";

import { buildWorkshopReceipt, receiptCustomer } from "@/lib/yookassa-receipt";

const base = {
  name: "Юлия",
  accountEmail: "guest@example.com",
  contact: "+7 909 000-00-00",
  description: "Мастер-класс по живописи",
  amountRub: 17500,
};

describe("buildWorkshopReceipt", () => {
  it("передаёт предоплату за услугу с УСН «Доходы» и без НДС", () => {
    expect(buildWorkshopReceipt({ ...base, kind: "prepayment" })).toEqual({
      customer: { full_name: "Юлия", email: "guest@example.com" },
      tax_system_code: 2,
      items: [{
        description: "Мастер-класс по живописи",
        quantity: 1,
        amount: { value: "17500.00", currency: "RUB" },
        vat_code: 1,
        payment_mode: "full_prepayment",
        payment_subject: "service",
      }],
      internet: "true",
    });
  });

  it("передаёт остаток как полный расчёт на фактическую сумму", () => {
    const receipt = buildWorkshopReceipt({ ...base, amountRub: 12000, kind: "balance" });
    expect(receipt.items[0]).toMatchObject({
      amount: { value: "12000.00", currency: "RUB" },
      payment_mode: "full_payment",
    });
  });

  it("не отправляет служебную почту Telegram и использует телефон", () => {
    expect(receiptCustomer({ name: "Гость", accountEmail: "telegram_123@telegram.prosetskaya.pro", contact: "8 (909) 000-00-00" }))
      .toEqual({ full_name: "Гость", phone: "79090000000" });
  });

  it("ограничивает название позиции требованиями ЮKassa", () => {
    const receipt = buildWorkshopReceipt({ ...base, description: "Ж".repeat(140), kind: "prepayment" });
    expect(receipt.items[0]?.description).toHaveLength(128);
  });

  it("не создаёт чек без реального способа связи", () => {
    expect(() => buildWorkshopReceipt({ ...base, accountEmail: null, contact: "нет контакта", kind: "prepayment" }))
      .toThrow("Для кассового чека");
  });
});
