/** Поиск по списку: запись подходит, если каждое слово запроса встречается хотя бы в одном из её полей. */
export function matchesText(values: (string | null | undefined)[], query: string) {
  const normalize = (text: string) => text.toLocaleLowerCase("ru-RU").replaceAll("ё", "е");
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const text = normalize(values.filter(Boolean).join(" "));
  return words.every((word) => text.includes(word));
}
