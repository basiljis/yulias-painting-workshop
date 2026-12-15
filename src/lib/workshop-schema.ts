import { z } from "zod";

export const workshopGoals = [
  "Чтобы научиться",
  "Для интерьера",
  "В подарок",
  "Для себя",
  "Для выставки",
] as const;

export const workshopDirections = [
  "Масляная живопись",
  "Цифровое искусство",
  "Смешанная техника",
  "Нужен совет художника",
] as const;

export const workshopGenres = [
  "Пейзаж",
  "Натюрморт",
  "Портрет",
  "Абстракция",
  "Сюжетная картина",
  "Пока не знаю",
] as const;

export const workshopParticipants = [
  "Индивидуально",
  "С партнёром",
  "С семьёй",
  "С друзьями",
] as const;

const contactSchema = z
  .string()
  .trim()
  .min(5, "Оставьте телефон или email для связи")
  .max(160, "Контакт не должен быть длиннее 160 символов")
  .refine((value) => {
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    const isPhone = value.replace(/\D/g, "").length >= 10;
    return isEmail || isPhone;
  }, "Укажите корректный телефон или email");

export const workshopSubmissionSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Расскажите, как к вам обращаться")
      .max(100, "Имя не должно быть длиннее 100 символов"),
    contact: contactSchema,
    goal: z.enum(workshopGoals, "Выберите цель мастер-класса"),
    direction: z.enum(workshopDirections, "Выберите направление"),
    genre: z.enum(workshopGenres, "Выберите жанр"),
    participants: z.enum(workshopParticipants, "Выберите формат участия"),
    referenceType: z.enum(["existing", "custom"]),
    artworkTitle: z.string().trim().max(160),
    comment: z.string().trim().max(2000, "Комментарий не должен быть длиннее 2000 символов"),
    consent: z.boolean().refine((value) => value, "Нужно согласие на обработку данных"),
    trap: z.string().max(200).optional().default(""),
  })
  .superRefine((value, context) => {
    if (value.referenceType === "existing" && !value.artworkTitle) {
      context.addIssue({
        code: "custom",
        path: ["artworkTitle"],
        message: "Выберите картину Юлии или загрузите свои референсы",
      });
    }
  });

export type WorkshopSubmission = z.infer<typeof workshopSubmissionSchema>;
