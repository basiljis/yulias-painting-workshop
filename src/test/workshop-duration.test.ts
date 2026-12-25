import { describe, expect, it } from "vitest";
import { workshopDateProblem, workshopHoursPerDay } from "@/lib/workshop-duration";

describe("Длительность занятия", () => {
  it("один день длится около шести часов", () => {
    expect(workshopHoursPerDay(1)).toBe(6);
  });
  it("два дня длятся примерно по три с половиной часа", () => {
    expect(workshopHoursPerDay(2)).toBe(3.5);
  });
  it("не допускает другое число дней", () => {
    expect(() => workshopHoursPerDay(3)).toThrow();
  });
});

describe("Выбор даты, открытой администратором", () => {
  it("разрешает личное согласование без календаря", () => {
    expect(workshopDateProblem("", [])).toBe("");
  });
  it("разрешает открытый день", () => {
    expect(workshopDateProblem("2027-01-05", ["2027-01-05"])).toBe("");
  });
  it("запрещает закрытый или занятый день", () => {
    expect(workshopDateProblem("2027-01-06", ["2027-01-05"])).not.toBe("");
  });
});