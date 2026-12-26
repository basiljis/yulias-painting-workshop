import { describe, expect, it } from "vitest";

import {
  groupGoal, groupParticipants, groupThemeValue,
  workshopGoals,
  workshopParticipants,
  workshopSubmissionSchema,
} from "@/lib/workshop-schema";

const validSubmission = {
  name: "Анна",
  contact: "anna@example.com",
  goal: "Для интерьера",
  direction: "Масляная живопись",
  genre: "Пейзаж",
  participants: "Индивидуально",
  participantCount: 1,
  materials: "Масло",
  interiorPhotoCount: 1,
  referenceType: "existing",
  artworkTitle: "В отражении",
  comment: "Хочу написать картину для гостиной",
  consent: true,
  trap: "",
};

describe("Заявка на мастер-класс", () => {
  it.each(workshopGoals.filter((goal) => goal !== groupGoal))("принимает цель «%s»", (goal) => {
    const result = workshopSubmissionSchema.safeParse({ ...validSubmission, goal, ...(goal === "Творческая встреча для двоих" ? { participants: "С партнёром", participantCount: 2 } : {}) });
    expect(result.success).toBe(true);
  });

  it.each(workshopParticipants)("принимает формат «%s»", (participants) => {
    const result = workshopSubmissionSchema.safeParse({ ...validSubmission, participants, participantCount: participants === "Индивидуально" ? 1 : 2 });
    expect(result.success).toBe(true);
  });

  it("требует выбрать картину, когда источником указана работа Юлии", () => {
    const result = workshopSubmissionSchema.safeParse({ ...validSubmission, artworkTitle: "" });
    expect(result.success).toBe(false);
  });

  it("разрешает собственную идею без выбора картины из галереи", () => {
    const result = workshopSubmissionSchema.safeParse({
      ...validSubmission,
      referenceType: "custom",
      artworkTitle: "",
    });
    expect(result.success).toBe(true);
  });

  it("не отправляет заявку без согласия на обработку данных", () => {
    const result = workshopSubmissionSchema.safeParse({ ...validSubmission, consent: false });
    expect(result.success).toBe(false);
  });

  it("для интерьера требует фото комнаты", () => {
    expect(workshopSubmissionSchema.safeParse({ ...validSubmission, interiorPhotoCount: 0 }).success).toBe(false);
  });
  it("для других целей фото интерьера не обязательно", () => {
    expect(workshopSubmissionSchema.safeParse({ ...validSubmission, goal: "Для себя и вдохновения", interiorPhotoCount: 0 }).success).toBe(true);
  });
  it("проверяет соответствие числа людей формату", () => {
    expect(workshopSubmissionSchema.safeParse({ ...validSubmission, participantCount: 2 }).success).toBe(false);
  });
  it("отклоняет неизвестный материал", () => {
    expect(workshopSubmissionSchema.safeParse({ ...validSubmission, materials: "Неизвестный" }).success).toBe(false);
  });
  it("не допускает больше двадцати участников (предел карточки проверяет сервер)", () => {
    expect(workshopSubmissionSchema.safeParse({ ...validSubmission, participants: "С друзьями", participantCount: 21 }).success).toBe(false);
  });
  it("не допускает цифровые инструменты", () => {
    expect(workshopSubmissionSchema.safeParse({ ...validSubmission, materials: "Цифровые инструменты" }).success).toBe(false);
  });
  it("отклоняет несуществующую дату записи", () => {
    expect(workshopSubmissionSchema.safeParse({ ...validSubmission, bookingDate: "2026-02-30" }).success).toBe(false);
  });
});


const groupSubmission = {
  ...validSubmission,
  goal: groupGoal,
  participants: groupParticipants,
  direction: groupThemeValue,
  genre: groupThemeValue,
  materials: groupThemeValue,
  groupSessionId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  bookingDate: "",
  referenceType: "custom",
  artworkTitle: "",
  interiorPhotoCount: 0,
};

describe("Групповая запись", () => {
  it("принимает запись на заданную тему без собственных референсов", () => {
    expect(workshopSubmissionSchema.safeParse(groupSubmission).success).toBe(true);
  });
  it("требует выбрать конкретную группу", () => {
    expect(workshopSubmissionSchema.safeParse({ ...groupSubmission, groupSessionId: "" }).success).toBe(false);
  });
  it("не допускает больше двадцати мест (свободные места проверяет база)", () => {
    expect(workshopSubmissionSchema.safeParse({ ...groupSubmission, participantCount: 21 }).success).toBe(false);
  });
  it("не допускает ноль мест", () => {
    expect(workshopSubmissionSchema.safeParse({ ...groupSubmission, participantCount: 0 }).success).toBe(false);
  });
  it("программа задана группой, а не индивидуальным сценарием", () => {
    expect(workshopSubmissionSchema.safeParse({ ...groupSubmission, participants: "Индивидуально" }).success).toBe(false);
  });
  it("не смешивает календарь персонального сеанса с групповой записью", () => {
    expect(workshopSubmissionSchema.safeParse({ ...groupSubmission, bookingDate: "2027-01-23" }).success).toBe(false);
    expect(workshopSubmissionSchema.safeParse({ ...validSubmission, groupSessionId: groupSubmission.groupSessionId }).success).toBe(false);
  });
});


describe("Дни и размер занятий без группового расписания", () => {
  it.each([1, 2])("принимает %i дней для индивидуального, семейного и командного участия", (sessionDays) => {
    for (const participants of ["Индивидуально", "С семьёй", "С командой"]) {
      const parsed = workshopSubmissionSchema.parse({ ...validSubmission, sessionDays, participants, participantCount: participants === "Индивидуально" ? 1 : 3, paintingSize: "small" });
      expect(parsed.sessionDays).toBe(sessionDays);
      expect(parsed.paintingSize).toBe("small");
    }
  });
  it.each([0, 3, 1.5])("отклоняет %i дней", (sessionDays) => {
    expect(workshopSubmissionSchema.safeParse({ ...validSubmission, sessionDays }).success).toBe(false);
  });
  it("принимает выбранную дату (её доступность проверяет сервер)", () => {
    expect(workshopSubmissionSchema.safeParse({ ...validSubmission, sessionDays: 1, bookingDate: "2027-01-20" }).success).toBe(true);
  });
  it("не разрешает уменьшать картину в группе по расписанию", () => {
    expect(workshopSubmissionSchema.safeParse({ ...groupSubmission, paintingSize: "small" }).success).toBe(false);
  });
});
