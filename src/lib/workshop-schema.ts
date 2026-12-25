import { z } from "zod";

export const workshopGoals = [
  "Попробовать живопись в мастерской",
  "В стиле великого мастера",
  "Для интерьера",
  "В подарок",
  "Мастер-класс в подарок",
  "Картина в подарок",
  "Для себя и вдохновения",
  "Для выставки или проекта",
  "Записаться в группу",
] as const;

export const groupGoal = "Записаться в группу";
/** Значение полей, которые в групповой записи определяет тема группы. */
export const groupThemeValue = "По теме группы";
export const groupParticipants = "Группа";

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
  "С командой",
] as const;

export const workshopMaterials = [
  "Масло", "Акрил", "Акварель", "Гуашь", "Пастель",
  "Смешанные материалы", "Нужен совет по материалам",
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
    // Список типов ведёт администратор; сервер сверяет название с опубликованными типами.
    goal: z.string().trim().min(2, "Выберите цель мастер-класса").max(120, "Выберите цель мастер-класса"),
    direction: z.enum([...workshopDirections, groupThemeValue], "Выберите направление"),
    genre: z.enum([...workshopGenres, groupThemeValue], "Выберите жанр"),
    participants: z.enum([...workshopParticipants, groupParticipants], "Выберите формат участия"),
    participantCount: z.coerce.number().int().min(1).max(20),
    materials: z.enum([...workshopMaterials, groupThemeValue], "Выберите материалы"),
    sessionDays: z.coerce.number().int().min(1, "Выберите 1 или 2 дня").max(2).default(2),
    paintingSize: z.enum(["standard", "small"]).default("standard"),
    bookingDate: z.union([z.iso.date(), z.literal("")]).default(""),
    groupSessionId: z.union([z.uuid(), z.literal("")]).default(""),
    interiorPhotoCount: z.number().int().min(0).max(3).default(0),
    referenceType: z.enum(["existing", "custom"]),
    artworkTitle: z.string().trim().max(160),
    comment: z.string().trim().max(2000, "Комментарий не должен быть длиннее 2000 символов"),
    consent: z.boolean().refine((value) => value, "Нужно согласие на обработку данных"),
    trap: z.string().max(200).optional().default(""),
  })
  .superRefine((value, context) => {
    if (value.goal === groupGoal) {
      if (!value.groupSessionId) {
        context.addIssue({ code: "custom", path: ["groupSessionId"], message: "Выберите дату и тему группы" });
      }
      if (value.participants !== groupParticipants || value.direction !== groupThemeValue ||
          value.genre !== groupThemeValue || value.materials !== groupThemeValue ||
          value.bookingDate !== "" || value.referenceType !== "custom" || value.paintingSize !== "standard" || value.sessionDays !== 2) {
        context.addIssue({ code: "custom", path: ["goal"], message: "Программа и материалы определяются темой группы" });
      }
      return;
    }
    if (value.groupSessionId || value.participants === groupParticipants ||
        [value.direction, value.genre, value.materials].includes(groupThemeValue)) {
      context.addIssue({ code: "custom", path: ["goal"], message: "Проверьте поля заявки" });
      return;
    }
    if (value.bookingDate) {
      context.addIssue({ code: "custom", path: ["bookingDate"], message: "Даты этого мастер-класса согласуем с Юлией лично" });
    }
    if (value.goal === "Для интерьера" && value.interiorPhotoCount === 0) {
      context.addIssue({ code: "custom", path: ["interiorPhotoCount"], message: "Приложите фото интерьера для подбора цвета" });
    }
    if ((value.participants === "Индивидуально" && value.participantCount !== 1) ||
        (value.participants === "С партнёром" && value.participantCount !== 2) ||
        (["С семьёй", "С друзьями", "С командой"].includes(value.participants) && value.participantCount < 2)) {
      context.addIssue({ code: "custom", path: ["participantCount"], message: "Укажите число участников, соответствующее формату" });
    }
    if (value.referenceType === "existing" && !value.artworkTitle) {
      context.addIssue({
        code: "custom",
        path: ["artworkTitle"],
        message: "Выберите картину Юлии или загрузите свои референсы",
      });
    }
  });

export type WorkshopSubmission = z.infer<typeof workshopSubmissionSchema>;
