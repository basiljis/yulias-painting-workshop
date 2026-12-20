import { createServerFn } from "@tanstack/react-start";

import { groupGoal, workshopSubmissionSchema } from "@/lib/workshop-schema";
import { estimateWorkshopPrice } from "@/lib/workshop-pricing";

const MAX_FILES = 3;
const MAX_FILE_SIZE = 8 * 1024 * 1024;
const allowedTypes: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function textValue(data: FormData, key: string) {
  const value = data.get(key);
  return typeof value === "string" ? value : "";
}

export const submitWorkshopRequest = createServerFn({ method: "POST" })
  .inputValidator((data: FormData) => {
    if (!(data instanceof FormData)) throw new Error("Expected form data");
    const references = data.getAll("references");
    const interior = data.getAll("interior");
    if (references.length > MAX_FILES || interior.length > MAX_FILES ||
        [...references, ...interior].some((file) => !(file instanceof File) || file.size === 0 || file.size > MAX_FILE_SIZE || !Object.hasOwn(allowedTypes, file.type))) {
      throw new Error("Добавьте до трёх изображений каждого типа, до 8 МБ каждое.");
    }
    const parsed = workshopSubmissionSchema.safeParse({
      name: textValue(data, "name"),
      contact: textValue(data, "contact"),
      goal: textValue(data, "goal"),
      direction: textValue(data, "direction"),
      genre: textValue(data, "genre"),
      participants: textValue(data, "participants"),
      participantCount: textValue(data, "participantCount"),
      materials: textValue(data, "materials"),
      bookingDate: textValue(data, "bookingDate"),
      groupSessionId: textValue(data, "groupSessionId"),
      interiorPhotoCount: interior.length,
      referenceType: textValue(data, "referenceType"),
      artworkTitle: textValue(data, "artworkTitle"),
      comment: textValue(data, "comment"),
      consent: textValue(data, "consent") === "true",
      trap: textValue(data, "trap"),
    });

    if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Проверьте поля заявки");
    return { submission: parsed.data, files: references as File[], interiorFiles: interior as File[] };
  })
  .handler(async ({ data }) => {
    const { submission } = data;
    const isGroup = submission.goal === groupGoal;
    const files = isGroup ? [] : data.files;
    const interiorFiles = isGroup ? [] : data.interiorFiles;
    const estimatedPrice = estimateWorkshopPrice(submission.goal, submission.participantCount);
    const id = crypto.randomUUID();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const uploadedPaths: string[] = [];
    const interiorPaths: string[] = [];

    for (const file of [...files, ...interiorFiles]) {
      const extension = allowedTypes[file.type];
      if (!extension) continue;
      const path = `${id}/${crypto.randomUUID()}.${extension}`;
      const { error } = await supabaseAdmin.storage
        .from("workshop-references")
        .upload(path, file, { contentType: file.type, upsert: false });

      if (error) {
        if (uploadedPaths.length) {
          await supabaseAdmin.storage.from("workshop-references").remove(uploadedPaths);
        }
        return {
          ok: false as const,
          message: "Не удалось загрузить референсы. Попробуйте ещё раз без них или позже.",
        };
      }
      uploadedPaths.push(path);
      if (interiorFiles.includes(file)) interiorPaths.push(path);
    }

    const { error } = await supabaseAdmin.from("workshop_requests").insert({
      id,
      name: submission.name,
      contact: submission.contact,
      goal: submission.goal,
      direction: submission.direction,
      genre: submission.genre,
      participants: submission.participants,
      participant_count: submission.participantCount,
      materials: submission.materials,
      booking_date: isGroup ? null : submission.bookingDate || null,
      group_session_id: isGroup ? submission.groupSessionId : null,
      estimated_price_rub: estimatedPrice,
      interior_paths: interiorPaths,
      reference_type: submission.referenceType,
      artwork_title: submission.referenceType === "existing" ? submission.artworkTitle : null,
      comment: submission.comment,
      reference_paths: uploadedPaths.filter((path) => !interiorPaths.includes(path)),
      consent: submission.consent,
    });

    if (error) {
      if (uploadedPaths.length) {
        await supabaseAdmin.storage.from("workshop-references").remove(uploadedPaths);
      }
      return {
        ok: false as const,
        message: isGroup ? "В этой группе не осталось нужного числа мест или запись закрыта. Выберите другую дату и отправьте заявку снова."
          : submission.bookingDate ? "Эта дата уже занята или закрыта. Выберите другую дату в календаре и отправьте заявку снова." : "Не удалось сохранить заявку. Пожалуйста, попробуйте ещё раз.",
      };
    }

    if (!submission.trap) {
      const { notifyOwner } = await import("@lovable.dev/email-js");
      let groupText = "";
      if (isGroup) {
        const { data: session } = await supabaseAdmin.from("group_sessions")
          .select("session_date, theme").eq("id", submission.groupSessionId).maybeSingle();
        groupText = session ? `${session.theme}, ${session.session_date}` : submission.groupSessionId;
      }
      const referenceText =
        submission.referenceType === "existing"
          ? `Картина Юлии: ${submission.artworkTitle}`
          : `Свои референсы: ${uploadedPaths.length} файл(ов)`;
      const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(submission.contact);
      await notifyOwner(
        {
          subject: "Новая заявка на мастер-класс",
          text: (isGroup ? [
            `Имя: ${submission.name}`,
            `Контакт: ${submission.contact}`,
            `Цель: ${submission.goal}`,
            `Группа: ${groupText}`,
            `Количество мест: ${submission.participantCount}`,
            `Комментарий: ${submission.comment || "—"}`,
            `ID заявки: ${id}`,
          ] : [
            `Имя: ${submission.name}`,
            `Контакт: ${submission.contact}`,
            `Цель: ${submission.goal}`,
            `Формат: ${submission.participants}`,
            `Количество участников: ${submission.participantCount}`,
            `Материалы: ${submission.materials}`,
            `Первый сеанс: ${submission.bookingDate || "Согласовать с Юлией"}`,
            `Предварительная стоимость: ${estimatedPrice} ₽`,
            `Фото интерьера: ${interiorPaths.length}`,
            `Направление: ${submission.direction}`,
            `Жанр: ${submission.genre}`,
            referenceText,
            `Комментарий: ${submission.comment || "—"}`,
            `ID заявки: ${id}`,
          ]).join("\n"),
          ...(isEmail ? { replyTo: submission.contact } : {}),
        },
        {
          apiKey: process.env["LOVABLE_API_KEY"],
          idempotencyKey: `workshop-request-${id}`,
        },
      );
    }

    return { ok: true as const, id };
  });
