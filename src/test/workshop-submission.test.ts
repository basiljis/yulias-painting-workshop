import { describe, expect, it } from "vitest";

import {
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
  referenceType: "existing",
  artworkTitle: "В отражении",
  comment: "Хочу написать картину для гостиной",
  consent: true,
  trap: "",
};

describe("Заявка на мастер-класс", () => {
  it.each(workshopGoals)("принимает цель «%s»", (goal) => {
    const result = workshopSubmissionSchema.safeParse({ ...validSubmission, goal });
    expect(result.success).toBe(true);
  });

  it.each(workshopParticipants)("принимает формат «%s»", (participants) => {
    const result = workshopSubmissionSchema.safeParse({ ...validSubmission, participants });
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
});
