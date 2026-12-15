import { createServerFn } from "@tanstack/react-start";

import { workshopSubmissionSchema } from "@/lib/workshop-schema";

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
    return data;
  })
  .handler(async ({ data }) => {
    const parsed = workshopSubmissionSchema.safeParse({
      name: textValue(data, "name"),
      contact: textValue(data, "contact"),
      goal: textValue(data, "goal"),
      direction: textValue(data, "direction"),
      genre: textValue(data, "genre"),
      participants: textValue(data, "participants"),
      referenceType: textValue(data, "referenceType"),
      artworkTitle: textValue(data, "artworkTitle"),
      comment: textValue(data, "comment"),
      consent: textValue(data, "consent") === "true",
      trap: textValue(data, "trap"),
    });

    if (!parsed.success) {
      return { ok: false as const, message: "Проверьте поля заявки и попробуйте ещё раз." };
    }

    const files = data
      .getAll("references")
      .filter((value): value is File => typeof File !== "undefined" && value instanceof File);

    if (
      files.length > MAX_FILES ||
      files.some(
        (file) => file.size > MAX_FILE_SIZE || !Object.hasOwn(allowedTypes, file.type),
      )
    ) {
      return {
        ok: false as const,
        message: "Добавьте до трёх изображений JPG, PNG или WEBP, каждое не больше 8 МБ.",
      };
    }

    const submission = parsed.data;
    const id = crypto.randomUUID();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const uploadedPaths: string[] = [];

    for (const file of files) {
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
    }

    const { error } = await supabaseAdmin.from("workshop_requests").insert({
      id,
      name: submission.name,
      contact: submission.contact,
      goal: submission.goal,
      direction: submission.direction,
      genre: submission.genre,
      participants: submission.participants,
      reference_type: submission.referenceType,
      artwork_title: submission.referenceType === "existing" ? submission.artworkTitle : null,
      comment: submission.comment,
      reference_paths: uploadedPaths,
      consent: submission.consent,
    });

    if (error) {
      if (uploadedPaths.length) {
        await supabaseAdmin.storage.from("workshop-references").remove(uploadedPaths);
      }
      return {
        ok: false as const,
        message: "Не удалось сохранить заявку. Пожалуйста, попробуйте ещё раз.",
      };
    }

    if (!submission.trap) {
      const { notifyOwner } = await import("@lovable.dev/email-js");
      const referenceText =
        submission.referenceType === "existing"
          ? `Картина Юлии: ${submission.artworkTitle}`
          : `Свои референсы: ${uploadedPaths.length} файл(ов)`;
      const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(submission.contact);
      await notifyOwner(
        {
          subject: "Новая заявка на мастер-класс",
          text: [
            `Имя: ${submission.name}`,
            `Контакт: ${submission.contact}`,
            `Цель: ${submission.goal}`,
            `Формат: ${submission.participants}`,
            `Направление: ${submission.direction}`,
            `Жанр: ${submission.genre}`,
            referenceText,
            `Комментарий: ${submission.comment || "—"}`,
            `ID заявки: ${id}`,
          ].join("\n"),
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
