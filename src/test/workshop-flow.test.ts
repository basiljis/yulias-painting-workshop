import { canCancelRequest } from "@/lib/request-status";
import { expect, it } from "vitest";
import { showGroupFields, workshopInitialStep, workshopStepIds, workshopStepLabel } from "@/lib/workshop-flow";

it("на странице персонального мастер-класса пропускает уже выбранный замысел", () => {
  expect(workshopInitialStep("Попробовать живопись в мастерской")).toBe(2);
});
it("на странице группы сразу открывает тему и дату", () => {
  expect(workshopInitialStep("Записаться в группу")).toBe(4);
});
it("на главной без выбора начинает с замысла", () => {
  expect(workshopInitialStep()).toBe(1);
});

it("индивидуальное участие скрывает групповые поля", () => {
  expect(showGroupFields("Индивидуально")).toBe(false);
  expect(showGroupFields("С семьёй")).toBe(true);
});
it("в групповой записи есть замысел, тема с датой и контакты", () => {
  expect(workshopStepIds("Записаться в группу")).toEqual([1, 4, 5]);
  expect(workshopStepLabel("Записаться в группу", 4)).toBe("Тема и дата");
});
it("персональная запись сохраняет все пять экранов", () => {
  expect(workshopStepIds("Для интерьера")).toEqual([1, 2, 3, 4, 5]);
});

describe("Отмена записи участником", () => {
  it.each([["new", true], ["confirmed", true], ["done", false], ["cancelled", false]])("статус %s: отмена доступна — %s", (status, allowed) => {
    expect(canCancelRequest(status ?? "")).toBe(allowed);
  });
});

it("вместо календаря персональной записи открывает дни и размер", () => {
  expect(workshopStepLabel("Для интерьера", 4)).toBe("Дни и размер");
});
