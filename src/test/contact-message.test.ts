import { describe, expect, it } from "vitest";

import { contactMessageSchema } from "@/lib/contact-message-schema";

const validMessage = {
  name: "Анна",
  contact: "anna@example.com",
  message: "Здравствуйте! Хочу узнать о мастер-классе.",
  consent: true,
  trap: "",
};

describe("Сообщение Юлии", () => {
  it("принимает сообщение с email и согласием", () => {
    expect(contactMessageSchema.safeParse(validMessage).success).toBe(true);
  });

  it("принимает телефон как контакт для ответа", () => {
    expect(contactMessageSchema.safeParse({ ...validMessage, contact: "+7 909 156-56-40" }).success).toBe(true);
  });

  it("не принимает пустое имя", () => {
    expect(contactMessageSchema.safeParse({ ...validMessage, name: " " }).success).toBe(false);
  });

  it("не принимает некорректный контакт", () => {
    expect(contactMessageSchema.safeParse({ ...validMessage, contact: "нет контакта" }).success).toBe(false);
  });

  it("не принимает слишком короткое сообщение", () => {
    expect(contactMessageSchema.safeParse({ ...validMessage, message: "Да" }).success).toBe(false);
  });

  it("требует согласие на обработку данных", () => {
    expect(contactMessageSchema.safeParse({ ...validMessage, consent: false }).success).toBe(false);
  });
});
