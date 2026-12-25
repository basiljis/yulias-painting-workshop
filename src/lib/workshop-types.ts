import { workshopCardCapacity } from "@/lib/workshop-pricing";
import { groupGoal, mainFormats, workshopGoals } from "@/lib/workshop-schema";
import { workshopScenarios } from "@/lib/workshop-scenarios";
import { workshopSlug } from "@/lib/workshop-slug";

/** Фильтры блока «Возможности»: внутри группы — «или», между группами — «и». */
export const workshopFilterGroups = [
  { label: "Формат", tags: ["Индивидуальный", "Для семьи", "Групповой"] },
  { label: "Уровень", tags: ["Для новичков", "Продвинутый"] },
  { label: "Задача", tags: ["По своему референсу", "Для интерьера", "В подарок", "Для себя"] },
];

export type ArtworkCaption = { title: string | null; author: string | null; year: string | null };

export type WorkshopTypeRow = {
  goal: string; slug?: string | null; note: string; description: string; details: string; steps: string; sort_order: number;
  seo_title?: string | null; meta_description?: string | null; h1?: string | null;
  capacity_text: string; price_rub: number | null; image_path: string | null; tags: string[]; second_image_path?: string | null;
  max_participants?: number | null;
  image_title?: string | null; image_author?: string | null; image_year?: string | null;
  second_image_title?: string | null; second_image_author?: string | null; second_image_year?: string | null;
};

export type WorkshopType = {
  goal: string; slug: string; note: string; description: string; details: string; steps: string[];
  seoTitle: string; metaDescription: string; h1: string;
  capacityText: string; maxParticipants: number; price: number; image: string | null; secondImage: string | null; tags: string[];
  imageCaption: ArtworkCaption; secondImageCaption: ArtworkCaption;
};

const personalSteps = [
  "По вашим задумкам и референсам я готовлю эскиз, и мы вместе его утверждаем.",
  "К сессии готовы эскиз, грунтованный холст с рисунком, этюдник, палитра, кисти и разбавители.",
  "За 1 день около 6 часов или за 2 дня примерно по 3,5 часа вы создаёте готовую картину с моей помощью.",
  "Если Юлия открыла свободные даты, можно выбрать первую встречу; иначе даты согласуем лично. Предусмотрены перерывы на кофе и еду.",
  "Меньшая картина: каждая сторона вдвое меньше, цена — половина стандартной.",
  "Возможен и большой холст — 100 × 100 или 200 × 200 см.",
];
const groupSteps = [
  "Небольшая группа пишет картину на заданную тему в назначенный день.",
  "Тему, описание и пример картины видно заранее при выборе даты.",
  "Можно занять одно или несколько мест, пока они свободны.",
];
const includedStep = "В стоимость входят холст или бумага, краски, кисти, палитра и расходные материалы.";

/** Сколько человек можно указать в одной заявке, пока администратор не задал другое число. */
export const defaultMaxParticipants = 5;
/** Верхняя граница, которую администратор может задать для карточки или группы. */
export const participantsCeiling = 20;

/** Пустая строка, если число участников укладывается в предел карточки; иначе — пояснение для посетителя. */
export function participantLimitProblem(count: number, max: number) {
  if (Number.isInteger(count) && count >= 1 && count <= max) return "";
  return max === 1 ? "Этот мастер-класс рассчитан на одного участника" : `Укажите от 1 до ${max} участников`;
}

/** Подпись «на сколько человек» в карточке, которая следует за числом участников. */
export function capacityTextFor(max: number) {
  return max === 1 ? "Рассчитано на 1 человека" : `Рассчитано на 1–${max} человек`;
}

/** Каждая непустая строка текста администратора — отдельный пункт «Как это проходит». */
export function parseSteps(text: string) {
  return text.split("\n").map((line) => line.trim()).filter(Boolean);
}

/** Цена типа, а если администратор её не задал — общая цена за участника. */
export function typePrice(price: number | null | undefined, basePrice: number) {
  return price ?? basePrice;
}

/** Встроенные типы нельзя удалить: на их названия опираются запись в группу и фото интерьера. */
export function isBuiltInType(goal: string) {
  return (workshopGoals as readonly string[]).includes(goal);
}

/** Тип подходит, если в каждой группе фильтров с выбором у него есть хотя бы одна выбранная отметка. */
export function matchesFilters(tags: string[], selected: string[]) {
  return workshopFilterGroups.every((group) => {
    const chosen = group.tags.filter((tag) => selected.includes(tag));
    return chosen.length === 0 || chosen.some((tag) => tags.includes(tag));
  });
}

/** Поиск по названию, описанию и отметкам: тип подходит, если в нём встречается каждое слово запроса. */
export function matchesSearch(type: { goal: string; note: string; description: string; details: string; tags: string[] }, query: string) {
  const words = query.toLocaleLowerCase("ru-RU").replaceAll("ё", "е").split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const text = [type.goal, type.note, type.description, type.details, ...type.tags].join(" ").toLocaleLowerCase("ru-RU").replaceAll("ё", "е");
  return words.every((word) => text.includes(word));
}

/** Собирает подпись к картине: автор слева, название и год справа. */
export function formatArtworkCaption(caption: ArtworkCaption) {
  const author = caption.author?.trim() ?? "";
  const title = caption.title?.trim() ?? "";
  const year = caption.year?.trim() ?? "";
  const work = [title ? `«${title}»` : "", year].filter(Boolean).join(" · ");
  return author || work ? { author, work } : null;
}

/** Собирает типы для сайта в порядке администратора; без данных из базы — тексты по умолчанию. */
export function buildWorkshopTypes(rows: WorkshopTypeRow[], basePrice: number, images: Map<string, string>, useDefaults = false): WorkshopType[] {
  if (useDefaults) {
    const emptyCaption: ArtworkCaption = { title: null, author: null, year: null };
    // Без данных из базы показываем только четыре основных формата.
    return workshopScenarios.filter((scenario) => (mainFormats as readonly string[]).includes(scenario.title)).map((scenario) => ({
      goal: scenario.title, slug: workshopSlug(scenario.title), note: scenario.note, description: scenario.hint, details: scenario.text,
      seoTitle: `${scenario.title} — мастер-класс с Юлией Просецкой`,
      metaDescription: `Запишитесь на мастер-класс с Юлией Просецкой. ${scenario.hint}`,
      h1: `${scenario.title}: ваш замысел на холсте`,
      steps: [...("steps" in scenario ? scenario.steps : scenario.title === groupGoal ? groupSteps : personalSteps), includedStep],
      capacityText: workshopCardCapacity(scenario.title),
      maxParticipants: scenario.title === "Индивидуальное занятие" ? 1 : scenario.title === groupGoal ? defaultMaxParticipants : 2, price: basePrice, image: null, secondImage: null, tags: [],
      imageCaption: emptyCaption, secondImageCaption: emptyCaption,
    }));
  }
  return [...rows].sort((a, b) => a.sort_order - b.sort_order || a.goal.localeCompare(b.goal)).map((row) => ({
    goal: row.goal, slug: row.slug || workshopSlug(row.goal), note: row.note, description: row.description, details: row.details, steps: parseSteps(row.steps),
    seoTitle: row.seo_title || `${row.goal} — мастер-класс с Юлией Просецкой`,
    metaDescription: row.meta_description || `Запишитесь на мастер-класс с Юлией Просецкой. ${row.description}`,
    h1: row.h1 || `${row.goal}: ваш замысел на холсте`,
    capacityText: row.capacity_text, maxParticipants: row.max_participants ?? defaultMaxParticipants, price: typePrice(row.price_rub, basePrice),
    image: (row.image_path ? images.get(row.image_path) : undefined) ?? null, tags: row.tags,
    secondImage: (row.second_image_path ? images.get(row.second_image_path) : undefined) ?? null,
    imageCaption: { title: row.image_title ?? null, author: row.image_author ?? null, year: row.image_year ?? null },
    secondImageCaption: { title: row.second_image_title ?? null, author: row.second_image_author ?? null, year: row.second_image_year ?? null },
  }));
}
