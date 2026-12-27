import { createServerFn } from "@tanstack/react-start";

import { canAddRequestDetails, detailFilesProblem, requestDetailsSchema } from "@/lib/request-details";
import { getCallerId } from "@/lib/workshop-caller.server";

const MAX_FILES = 3;
const MAX_FILE_SIZE = 8 * 1024 * 1024;
const allowedTypes: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

function textValue(data: FormData, key: string) {
  const value = data.get(key);
  return typeof value === "string" ? value : "";
}

/** Участник рассказывает о замысле и загружает референсы после подтверждения записи. */
export const saveRequestDetails = createServerFn({ method: "POST" })
  .inputValidator((data: FormData) => {
    if (!(data instanceof FormData)) throw new Error("Expected form data");
    const references = data.getAll("references");
    const interior = data.getAll("interior");
    if (references.length > MAX_FILES || interior.length > MAX_FILES ||
        [...references, ...interior].some((file) => !(file instanceof File) || file.size === 0 || file.size > MAX_FILE_SIZE || !Object.hasOwn(allowedTypes, file.type))) {
      throw new Error("Добавьте до трёх изображений каждого вида: JPG, PNG или WEBP, до 8 МБ каждое.");
    }
    const parsed = requestDetailsSchema.safeParse({
      requestId: textValue(data, "requestId"), purpose: textValue(data, "purpose"),
      materials: textValue(data, "materials"), idea: textValue(data, "idea"),
    });
    if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Проверьте поля");
    return { details: parsed.data, references: references as File[], interior: interior as File[] };
  })
  .handler(async ({ data }) => {
    const userId = await getCallerId();
    if (!userId) return { ok: false as const, message: "Войдите в личный кабинет и попробуйте ещё раз." };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: request } = await supabaseAdmin.from("workshop_requests")
      .select("id, user_id, name, goal, status, group_session_id, reference_paths, interior_paths")
      .eq("id", data.details.requestId).eq("user_id", userId).maybeSingle();
    if (!request) return { ok: false as const, message: "Запись не найдена." };
    if (!canAddRequestDetails(request)) return { ok: false as const, message: "Рассказать о замысле можно после подтверждения записи." };
    const problem = detailFilesProblem(request.reference_paths.length, data.references.length, "Референсы")
      || detailFilesProblem(request.interior_paths.length, data.interior.length, "Фото интерьера");
    if (problem) return { ok: false as const, message: problem };

    const uploaded: string[] = [];
    const interiorPaths: string[] = [];
    for (const file of [...data.references, ...data.interior]) {
      const extension = allowedTypes[file.type];
      if (!extension) continue;
      const path = `${request.id}/${crypto.randomUUID()}.${extension}`;
      const { error } = await supabaseAdmin.storage.from("workshop-references").upload(path, file, { contentType: file.type, upsert: false });
      if (error) {
        if (uploaded.length) await supabaseAdmin.storage.from("workshop-references").remove(uploaded);
        return { ok: false as const, message: "Не удалось загрузить изображения. Попробуйте ещё раз." };
      }
      uploaded.push(path);
      if (data.interior.includes(file)) interiorPaths.push(path);
    }

    const { data: saved, error } = await supabaseAdmin.from("workshop_requests").update({
      purpose: data.details.purpose, materials: data.details.materials, idea: data.details.idea,
      reference_paths: [...request.reference_paths, ...uploaded.filter((path) => !interiorPaths.includes(path))],
      interior_paths: [...request.interior_paths, ...interiorPaths],
      details_submitted_at: new Date().toISOString(),
    }).eq("id", request.id).eq("user_id", userId).eq("status", "confirmed").select("id").maybeSingle();
    if (error || !saved) {
      if (uploaded.length) await supabaseAdmin.storage.from("workshop-references").remove(uploaded);
      return { ok: false as const, message: "Не удалось сохранить. Попробуйте ещё раз." };
    }

    const { settleWithin, sendTimewebMail } = await import("@/lib/timeweb-mail.server");
    await settleWithin((async () => {
      const { ownerNoticeEmail } = await import("@/lib/email-content");
      const { currentSiteOrigin } = await import("@/lib/site-url.server");
      const { notifyTelegramAdmins } = await import("@/lib/telegram.server");
      const { mailTextForTelegram } = await import("@/lib/telegram-auth");
      const notice = ownerNoticeEmail({
        subject: "Участник рассказал о замысле",
        kicker: "Личный кабинет",
        title: "Детали картины",
        intro: `${request.name} дополнил(а) подтверждённую запись «${request.goal}».`,
        rows: [
          ["Для чего картина", data.details.purpose],
          ["Материалы", data.details.materials],
          ["Замысел", data.details.idea || "—"],
          ["Новых референсов", String(uploaded.length - interiorPaths.length)],
          ["Новых фото интерьера", String(interiorPaths.length)],
        ],
        siteUrl: currentSiteOrigin(),
      });
      await Promise.all([
        sendTimewebMail({ ...notice, notificationId: `request-details-${request.id}-${Date.now()}` }),
        notifyTelegramAdmins(mailTextForTelegram(notice.text)),
      ]);
    })().catch((error: unknown) => {
      console.error(`[request details] notice failed: ${error instanceof Error ? error.message : "unknown error"}`);
    }));
    return { ok: true as const };
  });
