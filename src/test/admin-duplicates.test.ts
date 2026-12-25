import { describe, expect, it } from "vitest";
import { copyName, duplicateGroup, duplicateWorkshop } from "@/lib/admin-duplicates";

describe("Скрытые копии", () => {
  it("копирует группу с датами и текстом, но без личности исходной группы и занятых мест", () => {
    const source = { id: "original", date: "2027-01-10", secondDate: "2027-01-12", theme: "Зимний лес", description: "Пишем лес", price: "35000", capacity: "5", seatsTaken: 3, published: true, imagePath: "forest.webp", file: null };
    const copy = duplicateGroup(source);
    expect(copy).toEqual({ ...source, id: null, theme: "Зимний лес — копия", seatsTaken: 0, published: false });
    copy.date = "2027-02-01";
    copy.description = "Новый текст";
    expect(source.date).toBe("2027-01-10");
    expect(source.seatsTaken).toBe(3);
    expect(source.published).toBe(true);
  });
  it("создаёт скрытый новый тип с редактируемым уникальным названием, сохраняя содержание и картины", () => {
    const source = { isNew: false, goal: "Живопись", description: "Текст", details: "Программа", imagePath: "first.webp", secondImagePath: "second.webp", tags: ["Для себя"], published: true, file: null, secondFile: null };
    const copy = duplicateWorkshop(source, ["Живопись", "Живопись — копия"]);
    expect(copy).toEqual({ ...source, isNew: true, goal: "Живопись — копия 2", published: false });
    copy.tags.push("Для новичков");
    copy.goal = "Акварель";
    expect(source.tags).toEqual(["Для себя"]);
    expect(source.goal).toBe("Живопись");
  });
  it("название копии помещается в ограничение формы", () => {
    expect(copyName("А".repeat(120), [])).toHaveLength(120);
  });
});