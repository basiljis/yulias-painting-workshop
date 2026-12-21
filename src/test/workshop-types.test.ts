import { describe, expect, it } from "vitest";
import { buildWorkshopTypes, formatArtworkCaption, isBuiltInType, matchesFilters, matchesSearch, parseSteps, typePrice } from "@/lib/workshop-types";

describe("Типы мастер-классов", () => {
  it("возвращает обе фотографии, сохраняя первую для карточки", () => {
    const [type] = buildWorkshopTypes([{ goal: "Картина", note: "", description: "", details: "", steps: "", sort_order: 1,
      seo_title: "Мастер-класс по живописи — запись", meta_description: "Создайте картину с художником и запишитесь на мастер-класс.", h1: "Ваш замысел на холсте",
      capacity_text: "1", price_rub: null, image_path: "first.webp", image_title: "В отражении", image_author: "Юлия Просецкая", image_year: "2020",
      second_image_path: "second.webp", second_image_title: "Вечерний покой", second_image_author: "Юлия Просецкая", second_image_year: "2023", tags: [] }],
      35000, new Map([["first.webp", "https://example.com/first.webp"], ["second.webp", "https://example.com/second.webp"]]));
    expect(type).toMatchObject({
      image: "https://example.com/first.webp", secondImage: "https://example.com/second.webp",
      seoTitle: "Мастер-класс по живописи — запись", metaDescription: "Создайте картину с художником и запишитесь на мастер-класс.", h1: "Ваш замысел на холсте",
      imageCaption: { title: "В отражении", author: "Юлия Просецкая", year: "2020" },
      secondImageCaption: { title: "Вечерний покой", author: "Юлия Просецкая", year: "2023" },
    });
  });
  it("форматирует подпись картины с названием, автором и годом", () => {
    expect(formatArtworkCaption({ title: "В отражении", author: "Юлия Просецкая", year: "2020" }))
      .toEqual({ author: "Юлия Просецкая", work: "«В отражении» · 2020" });
    expect(formatArtworkCaption({ title: "Юбилейный букет", author: "Юлия Просецкая", year: null }))
      .toEqual({ author: "Юлия Просецкая", work: "«Юбилейный букет»" });
    expect(formatArtworkCaption({ title: "", author: " ", year: null })).toBeNull();
  });
  it("задача «Для себя» показывает только мастер-классы с этой отметкой", () => {
    expect(matchesFilters(["Индивидуальный", "Для себя"], ["Для себя"])).toBe(true);
    expect(matchesFilters(["Индивидуальный", "В подарок"], ["Для себя"])).toBe(false);
    expect(matchesFilters(["Для себя"], ["Для себя", "В подарок"])).toBe(true);
  });
  it("цена типа важнее общей, пустая цена — общая", () => {
    expect(typePrice(42000, 35000)).toBe(42000);
    expect(typePrice(null, 35000)).toBe(35000);
  });
  it("каждая непустая строка — отдельный пункт «Как это проходит»", () => {
    expect(parseSteps("Первый\n\n  Второй  \n")).toEqual(["Первый", "Второй"]);
  });
  it("показывает типы администратора в его порядке, а без данных — восемь типов по умолчанию", () => {
    const row = { note: "", description: "Описание", details: "Текст", steps: "Шаг 1\nШаг 2", capacity_text: "Только для одного",
      price_rub: null, image_path: null, tags: ["Для новичков"] };
    const types = buildWorkshopTypes([
      { ...row, goal: "Новый", sort_order: 2 },
      { ...row, goal: "Для интерьера", sort_order: 1, price_rub: 50000, image_path: "types/a.webp" },
    ], 35000, new Map([["types/a.webp", "https://example.com/a.webp"]]));
    expect(types.map((type) => type.goal)).toEqual(["Для интерьера", "Новый"]);
    expect(types[0]).toMatchObject({ steps: ["Шаг 1", "Шаг 2"], capacityText: "Только для одного", price: 50000, image: "https://example.com/a.webp" });
    expect(types[1]).toMatchObject({ price: 35000, image: null });
    expect(buildWorkshopTypes([], 35000, new Map(), true)).toHaveLength(8);
    expect(buildWorkshopTypes([], 35000, new Map())).toHaveLength(0);
  });
  it("фильтры: внутри группы — любой из выбранных, между группами — все", () => {
    const tags = ["Индивидуальный", "Для новичков"];
    expect(matchesFilters(tags, [])).toBe(true);
    expect(matchesFilters(tags, ["Индивидуальный", "Групповой"])).toBe(true);
    expect(matchesFilters(tags, ["Групповой"])).toBe(false);
    expect(matchesFilters(tags, ["Индивидуальный", "Продвинутый"])).toBe(false);
    expect(matchesFilters(tags, ["Индивидуальный", "Для новичков"])).toBe(true);
  });
  it("встроенные типы нельзя удалить, добавленные — можно", () => {
    expect(isBuiltInType("Записаться в группу")).toBe(true);
    expect(isBuiltInType("Новый мастер-класс")).toBe(false);
  });
  it("поиск находит мастер-класс по словам из названия, описания и отметок, без учёта регистра и «ё»", () => {
    const type = { goal: "Для интерьера", note: "Под ваш дом", description: "Картина в тёплой палитре", details: "", tags: ["Для семьи"] };
    expect(matchesSearch(type, "")).toBe(true);
    expect(matchesSearch(type, "  ИНТЕРЬЕР теплой ")).toBe(true);
    expect(matchesSearch(type, "семьи")).toBe(true);
    expect(matchesSearch(type, "интерьер выставка")).toBe(false);
  });
});
