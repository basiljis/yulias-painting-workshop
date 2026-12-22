import { describe, expect, it } from "vitest";
import { groupDateStatus, groupLast, sessionsOnDate } from "@/lib/group-calendar";

describe("Групповое расписание", () => {
  const sessions = [
    { id: "full", date: "2026-12-23", seatsLeft: 0 },
    { id: "available", date: "2026-12-25", seatsLeft: 2 },
    { id: "second", date: "2026-12-25", secondDate: "2026-12-28", seatsLeft: 0 },
  ];
  it("ставит группу после всех остальных, сохраняя их порядок", () => {
    expect(groupLast([{ goal: "Группа" }, { goal: "Семья" }, { goal: "Сертификат" }], "Группа").map((item) => item.goal)).toEqual(["Семья", "Сертификат", "Группа"]);
  });
  it("показывает обычные мастер-классы, затем группу и затем подарок", () => {
    const types = [{ goal: "Подарок" }, { goal: "Группа" }, { goal: "Семья" }];
    expect(groupLast(groupLast(types, "Группа"), "Подарок").map((item) => item.goal)).toEqual(["Семья", "Группа", "Подарок"]);
  });
  it("отмечает полностью занятый день, не скрывая занятие", () => {
    expect(groupDateStatus(sessions, "2026-12-23")).toBe("full");
    expect(sessionsOnDate(sessions, "2026-12-23")).toEqual([sessions[0]]);
  });
  it("показывает все темы выбранной даты и свободные места при смешанной загрузке", () => {
    expect(groupDateStatus(sessions, "2026-12-25")).toBe("available");
    expect(sessionsOnDate(sessions, "2026-12-25").map((item) => item.id)).toEqual(["available", "second"]);
  });
  it("показывает группу и во второй день занятия", () => {
    expect(groupDateStatus(sessions, "2026-12-28")).toBe("full");
    expect(sessionsOnDate(sessions, "2026-12-28").map((item) => item.id)).toEqual(["second"]);
  });
  it("не отмечает дату без занятий", () => {
    expect(groupDateStatus(sessions, "2026-12-24")).toBe("empty");
    expect(sessionsOnDate(sessions, "2026-12-24")).toEqual([]);
  });
});