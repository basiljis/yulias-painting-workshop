import { describe, expect, it } from "vitest";
import { canAddRequestDetails, detailFilesProblem, requestDetailsSchema } from "@/lib/request-details";
import { duoGoal, individualGoal, certificateGoal, mainFormats, simplifiedParticipants, workshopSubmissionSchema, laterDetails } from "@/lib/workshop-schema";
import { workshopInitialStep, workshopStepIds } from "@/lib/workshop-flow";
import { buildWorkshopTypes } from "@/lib/workshop-types";
import { groupAvailabilityLabel, groupSizeLabel } from "@/lib/group-dates";

const valid = { name: "Анна", contact: "anna@example.com", goal: individualGoal, ...laterDetails,
  participants: "Индивидуально", participantCount: 1, referenceType: "custom", artworkTitle: "", comment: "", consent: true, sessionDays: 1 };

describe("Четыре формата и короткая запись", () => {
  it("показывает только четыре основных формата, если данные временно недоступны", () => {
    expect(buildWorkshopTypes([], 35000, new Map(), true).map((type) => type.goal).sort()).toEqual([...mainFormats].sort());
  });
  it.each([individualGoal, duoGoal, certificateGoal])("у «%s» три шага, на странице формата выбор пропущен", (goal) => {
    expect(workshopStepIds(goal)).toEqual([1, 4, 5]);
    expect(workshopInitialStep(goal)).toBe(4);
  });
  it("разрешает индивидуальную запись без готового замысла, референсов и фото интерьера", () => {
    expect(workshopSubmissionSchema.safeParse(valid).success).toBe(true);
  });
  it("в индивидуальном формате только один участник", () => {
    expect(simplifiedParticipants(individualGoal, 1)).toBe(true);
    expect(workshopSubmissionSchema.safeParse({ ...valid, participantCount: 2, participants: "С партнёром" }).success).toBe(false);
  });
  it("творческая встреча — только для двоих", () => {
    expect(workshopSubmissionSchema.safeParse({ ...valid, goal: duoGoal, participantCount: 2, participants: "С партнёром" }).success).toBe(true);
    expect(workshopSubmissionSchema.safeParse({ ...valid, goal: duoGoal }).success).toBe(false);
  });
  it("сертификат на одного или двоих", () => {
    expect(simplifiedParticipants(certificateGoal, 1)).toBe(true);
    expect(simplifiedParticipants(certificateGoal, 2)).toBe(true);
    expect(simplifiedParticipants(certificateGoal, 3)).toBe(false);
  });
});

describe("Детали картины в кабинете", () => {
  it.each(["new", "done", "cancelled"])("при статусе %s нельзя заполнять замысел", (status) => {
    expect(canAddRequestDetails({ status, goal: individualGoal })).toBe(false);
  });
  it("подтверждённая индивидуальная запись допускает детали", () => {
    expect(canAddRequestDetails({ status: "confirmed", goal: individualGoal })).toBe(true);
  });
  it("в группе замысел задан, у сертификата согласуется с получателем", () => {
    expect(canAddRequestDetails({ status: "confirmed", goal: "Записаться в группу" })).toBe(false);
    expect(canAddRequestDetails({ status: "confirmed", goal: certificateGoal })).toBe(false);
  });
  it("разрешает рассказ об интерьере без фото — их можно добавить позже", () => {
    expect(requestDetailsSchema.safeParse({ requestId: "11111111-1111-4111-8111-111111111111", purpose: "Для интерьера", materials: "Масло", idea: "" }).success).toBe(true);
  });
  it("ограничивает хранимые фотографии, чтобы повторная загрузка не была бесконечной", () => {
    expect(detailFilesProblem(3, 3, "Референсы")).toBe("");
    expect(detailFilesProblem(4, 3, "Референсы")).not.toBe("");
  });
});

it("посетитель видит размер группы, а не количество непроданных мест", () => {
  expect(groupSizeLabel(3)).toBe("В группе всего 3 человека");
  expect(groupAvailabilityLabel({ capacity: 3, seatsLeft: 1 })).toBe("В группе всего 3 человека");
  expect(groupAvailabilityLabel({ capacity: 3, seatsLeft: 3 })).toBe("В группе всего 3 человека");
  expect(groupAvailabilityLabel({ capacity: 3, seatsLeft: 0 })).toBe("Все места заняты");
});
