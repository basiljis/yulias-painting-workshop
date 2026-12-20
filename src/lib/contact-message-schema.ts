import { z } from "zod";

export const contactMessageSchema = z.object({
  name: z.string().trim().min(2, "Расскажите, как к вам обращаться").max(100, "Имя не должно быть длиннее 100 символов"),
  contact: z.string().trim().min(5, "Оставьте телефон или email для связи").max(160, "Контакт не должен быть длиннее 160 символов").refine((value) => {
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    const isPhone = value.replace(/\D/g, "").length >= 10;
    return isEmail || isPhone;
  }, "Укажите корректный телефон или email"),
  message: z.string().trim().min(5, "Напишите сообщение (не менее 5 символов)").max(5000, "Сообщение не должно быть длиннее 5000 символов"),
  consent: z.boolean().refine((value) => value, "Нужно согласие на обработку данных"),
  trap: z.string().max(200).optional().default(""),
});

export type ContactMessageInput = z.infer<typeof contactMessageSchema>;
