import { describe, expect, it } from "vitest";

import { createUserSchema } from "@/lib/admin-users-schema";
import { signupSchema } from "@/lib/auth-email-schema";
import {
  TELEGRAM_EMAIL_DOMAIN, finishTelegramSchema, isTelegramEmail, mailTextForTelegram, parseCallback, parseStartToken,
  telegramContact, telegramDisplayName, telegramUpdateSchema, visibleEmail,
} from "@/lib/telegram-auth";

const token = "abcdefghijklmnopqrstuvwxyz012345";

describe("вход через Telegram", () => {
  it("принимает только код из ссылки входа", () => {
    expect(parseStartToken(`/start ${token}`)).toBe(token);
    expect(parseStartToken(`/start@workshop_bot ${token}`)).toBe(token);
    expect(parseStartToken("/start")).toBeNull();
    expect(parseStartToken("/start short")).toBeNull();
    expect(parseStartToken(`/start ${token} extra`)).toBeNull();
    expect(parseStartToken(`привет ${token}`)).toBeNull();
  });

  it("разбирает только кнопки подтверждения и отмены", () => {
    const id = "26bc104a-0b24-497d-93db-a81df6e5a8b3";
    expect(parseCallback(`ok:${id}`)).toEqual({ action: "ok", id });
    expect(parseCallback(`no:${id}`)).toEqual({ action: "no", id });
    expect(parseCallback(`yes:${id}`)).toBeNull();
    expect(parseCallback("ok:not-a-uuid")).toBeNull();
  });

  it("служебную почту Telegram-кабинета нельзя занять через регистрацию или ручное добавление", () => {
    const email = `tg-1@${TELEGRAM_EMAIL_DOMAIN}`;
    expect(isTelegramEmail(email.toUpperCase())).toBe(true);
    expect(isTelegramEmail("anna@example.com")).toBe(false);
    expect(signupSchema.safeParse({ name: "Анна", email, password: "12345678" }).success).toBe(false);
    expect(createUserSchema.safeParse({ name: "Анна", email }).success).toBe(false);
    expect(signupSchema.safeParse({ name: "Анна", email: "anna@example.com", password: "12345678" }).success).toBe(true);
  });

  it("не показывает служебную почту и собирает имя и контакт из Telegram", () => {
    expect(visibleEmail(`tg-1@${TELEGRAM_EMAIL_DOMAIN}`)).toBe("");
    expect(visibleEmail("anna@example.com")).toBe("anna@example.com");
    expect(telegramDisplayName({ first_name: "Анна", last_name: "К." })).toBe("Анна К.");
    expect(telegramDisplayName({ username: "anna" })).toBe("anna");
    expect(telegramDisplayName({})).toBe("Участник");
    expect(telegramContact("anna")).toBe("https://t.me/anna");
    expect(telegramContact("")).toBe("Telegram");
  });

  it("отправляет в Telegram текст письма без служебного подвала", () => {
    const text = "Новая заявка\n\nАнна оставила заявку.\n\nПравила посещения: https://prosetskaya.pro/rules\nПолитика";
    expect(mailTextForTelegram(text)).toBe("Новая заявка\n\nАнна оставила заявку.");
  });

  it("отклоняет неправильные формы сообщений бота", () => {
    expect(telegramUpdateSchema.safeParse({ update_id: 1, message: { text: "/start", chat: { id: 12, type: "private" }, from: { id: 12, username: "anna" } } }).success).toBe(true);
    expect(telegramUpdateSchema.safeParse({ update_id: 1, message: { chat: { id: "12", type: "private" } } }).success).toBe(false);
    expect(telegramUpdateSchema.safeParse({ update_id: 1, callback_query: { id: "1", from: { id: -12 } } }).success).toBe(false);
  });

  it("опрос входа требует номер и секрет браузера", () => {
    const id = "26bc104a-0b24-497d-93db-a81df6e5a8b3";
    expect(finishTelegramSchema.safeParse({ id, secret: "a".repeat(43) }).success).toBe(true);
    expect(finishTelegramSchema.safeParse({ id, secret: "short" }).success).toBe(false);
    expect(finishTelegramSchema.safeParse({ id: "1", secret: "a".repeat(43) }).success).toBe(false);
  });
});
