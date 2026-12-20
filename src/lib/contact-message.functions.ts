import { createServerFn } from "@tanstack/react-start";

import { contactMessageSchema } from "@/lib/contact-message-schema";

export const submitContactMessage = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => {
    const parsed = contactMessageSchema.safeParse(data);
    if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Проверьте поля сообщения");
    return parsed.data;
  })
  .handler(async ({ data }) => {
    const id = crypto.randomUUID();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("contact_messages").insert({
      id,
      name: data.name,
      contact: data.contact,
      message: data.message,
      consent: data.consent,
    });

    if (error) return { ok: false as const, message: "Не удалось сохранить сообщение. Пожалуйста, попробуйте ещё раз." };
    if (data.trap) return { ok: true as const, id };

    const { notifyOwner } = await import("@lovable.dev/email-js");
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.contact);
    await notifyOwner(
      {
        subject: "Новое сообщение для Юлии",
        text: [`Имя: ${data.name}`, `Контакт: ${data.contact}`, "", data.message, "", `ID сообщения: ${id}`].join("\n"),
        ...(isEmail ? { replyTo: data.contact } : {}),
      },
      { apiKey: process.env["LOVABLE_API_KEY"], idempotencyKey: `contact-message-${id}` },
    );

    return { ok: true as const, id };
  });
