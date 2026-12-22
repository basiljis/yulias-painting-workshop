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

    const { sendTimewebMail, settleWithin } = await import("@/lib/timeweb-mail.server");
    const { ownerNoticeEmail } = await import("@/lib/email-content");
    const { currentSiteOrigin } = await import("@/lib/site-url.server");
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.contact);
    const notice = ownerNoticeEmail({
      subject: "Новое сообщение для Юлии",
      kicker: "Сообщение с сайта",
      title: "Новое сообщение",
      intro: `${data.name} написал(а) вам через форму «Написать Юлии».`,
      rows: [["Имя", data.name], ["Контакт", data.contact], ["Сообщение", data.message]],
      siteUrl: currentSiteOrigin(),
    });
    const { notifyTelegramAdmins } = await import("@/lib/telegram.server");
    const { mailTextForTelegram } = await import("@/lib/telegram-auth");
    await settleWithin(Promise.all([
      sendTimewebMail({ ...notice, notificationId: `contact-message-${id}`, ...(isEmail ? { replyTo: data.contact } : {}) }),
      notifyTelegramAdmins(mailTextForTelegram(notice.text)),
    ]));

    return { ok: true as const, id };
  });
