import { describe, expect, it } from "vitest";

import { buildTimewebMessage } from "@/lib/timeweb-mail.server";

describe("Уведомления через Timeweb Почту", () => {
  it("отправляет уведомление Юлии с сайта и сохраняет контакт для ответа", () => {
    const message = buildTimewebMessage({
      subject: "Новая заявка на мастер-класс",
      text: "Имя: Анна",
      notificationId: "workshop-request-test",
      replyTo: "anna@example.com",
    });

    expect(message.to).toBe("info@prosetskaya.ru");
    expect(message.from).toContain("info@prosetskaya.ru");
    expect(message.replyTo).toBe("anna@example.com");
    expect(message.messageId).toBe("<workshop-request-test@prosetskaya.ru>");
  });

  it("не добавляет адрес для ответа, когда посетитель оставил телефон", () => {
    const message = buildTimewebMessage({
      subject: "Новое сообщение для Юлии",
      text: "Контакт: +7 909 156-56-40",
      notificationId: "contact-message-test",
    });

    expect(message).not.toHaveProperty("replyTo");
  });
});
