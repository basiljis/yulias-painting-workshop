import { z } from "zod";
import { groupGoal, isCertificateGoal, workshopMaterials } from "@/lib/workshop-schema";

/** Для чего пишется картина: участник отвечает в кабинете после подтверждения записи. */
export const paintingPurposes = [
  "Для себя", "Для интерьера", "В подарок", "В манере любимого художника", "Для выставки или проекта", "Пока не знаю",
] as const;

/** Сколько изображений каждого вида хранится у одной заявки. */
export const maxDetailFiles = 6;

export const requestDetailsSchema = z.object({
  requestId: z.uuid(),
  purpose: z.enum(paintingPurposes, "Выберите, для чего будет картина"),
  materials: z.enum(workshopMaterials, "Выберите материалы или попросите совет"),
  idea: z.string().trim().max(2000, "Описание не должно быть длиннее 2000 символов"),
});

/** Рассказать о замысле можно только по подтверждённой записи, где сюжет выбирает сам участник. */
export function canAddRequestDetails(request: { status: string; goal: string; group_session_id?: string | null }) {
  return request.status === "confirmed" && request.goal !== groupGoal && !request.group_session_id && !isCertificateGoal(request.goal);
}

/** Пустая строка, если новые файлы помещаются; иначе — пояснение для участника. */
export function detailFilesProblem(stored: number, added: number, label: string) {
  return stored + added <= maxDetailFiles ? "" : `${label}: можно хранить не больше ${maxDetailFiles} изображений, уже загружено ${stored}.`;
}
