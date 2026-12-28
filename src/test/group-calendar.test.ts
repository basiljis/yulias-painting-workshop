import { describe, expect, it } from "vitest";
import { groupBookingOpen, groupTicketCount, groupDateStatus, groupLast, sessionsOnDate, visibleGroupSessions } from "@/lib/group-calendar";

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
  it("до выбора даты показывает список всех групп, включая занятые для просмотра подробностей", () => {
    expect(visibleGroupSessions(sessions, "").map((session) => session.id)).toEqual(["full", "available", "second"]);
  });
  it("при выборе даты оставляет только занятия этого дня, включая второй день", () => {
    expect(visibleGroupSessions(sessions, "2026-12-28").map((session) => session.id)).toEqual(["second"]);
  });
});
it("количество билетов из афиши переносится в заявку, без превышения размера группы", () => {
  expect(groupTicketCount(2, 3)).toBe(2);
  expect(groupTicketCount(8, 3)).toBe(3);
  expect(groupTicketCount(0, 3)).toBe(1);
  expect(groupTicketCount(1.5, 3)).toBe(1);
});
it("запись доступна до первого дня включительно, но не на второй день", () => {
  expect(groupBookingOpen("2027-01-09", "2027-01-08")).toBe(true);
  expect(groupBookingOpen("2027-01-09", "2027-01-09")).toBe(true);
  expect(groupBookingOpen("2027-01-09", "2027-01-10")).toBe(false);
});
