import { z } from "zod";

import { isTelegramEmail } from "@/lib/telegram-auth";

// Служебные адреса Telegram-кабинетов нельзя занять или запросить через формы входа.
const email = z.string().trim().toLowerCase().email("Укажите корректную почту").max(254)
  .refine((value) => !isTelegramEmail(value), "Укажите корректную почту");

export const signupSchema = z.object({
  name: z.string().trim().min(1, "Укажите имя").max(120),
  email,
  password: z.string().min(8, "Пароль должен быть не короче 8 символов.").max(72, "Пароль слишком длинный."),
});

export const passwordResetSchema = z.object({ email });

/** Не больше трёх писем входа на один адрес в час — чужую почту нельзя засыпать письмами. */
export const AUTH_EMAILS_PER_HOUR = 3;
