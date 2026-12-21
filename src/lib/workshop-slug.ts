const letters: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o",
  п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
};

/** Латинский адрес из названия; совпадает с правилом базы (функция workshop_slug). */
export function workshopSlug(name: string) {
  const text = [...name.toLowerCase()].map((char) => letters[char] ?? char).join("");
  return text.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "workshop";
}

export type WorkshopAddress = { kind: "page"; slug: string } | { kind: "redirect"; slug: string } | { kind: "missing" };

/** Новый адрес открывает страницу, прежний кириллический (название) переадресуется, остальное не найдено. */
export function resolveWorkshopAddress(types: ReadonlyArray<{ goal: string; slug: string }>, segment: string): WorkshopAddress {
  if (types.some((type) => type.slug === segment)) return { kind: "page", slug: segment };
  const legacy = types.find((type) => type.goal === segment);
  return legacy ? { kind: "redirect", slug: legacy.slug } : { kind: "missing" };
}
