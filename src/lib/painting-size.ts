/** Общая подпись размера картины для формы заявки и уведомлений. */
export function paintingSizeLabel(size: string) {
  return size === "small" ? "Меньшая картина · половина стоимости" : "Стандартная картина";
}