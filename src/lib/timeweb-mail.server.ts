import nodemailer from "nodemailer";

const mailbox = "info@prosetskaya.ru";

type TimewebMail = {
  /** Получатель; без него письмо уходит в ящик мастерской. */
  to?: string;
  subject: string;
  text: string;
  html?: string;
  notificationId: string;
  replyTo?: string;
};

export function buildTimewebMessage({ to, subject, text, html, notificationId, replyTo }: TimewebMail) {
  return {
    from: `"Мастерская Юлии Просецкой" <${mailbox}>`,
    to: to ?? mailbox,
    subject,
    text,
    ...(html ? { html } : {}),
    messageId: `<${notificationId.replace(/[^a-zA-Z0-9._-]/g, "-")}@prosetskaya.ru>`,
    ...(replyTo ? { replyTo } : {}),
  };
}

/** Все письма сайта уходят с ящика мастерской через Timeweb Почту. */
export async function sendTimewebMail(input: TimewebMail) {
  const password = process.env["TIMEWEB_SMTP_PASSWORD"];
  if (!password) {
    console.error("[Timeweb mail] TIMEWEB_SMTP_PASSWORD is not configured");
    return { sent: false as const };
  }

  try {
    // A transport belongs to this request only; no socket is shared between visitors.
    const transporter = nodemailer.createTransport({
      host: "smtp.timeweb.ru",
      port: 465,
      secure: true,
      auth: { user: mailbox, pass: password },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
    await transporter.sendMail(buildTimewebMessage(input));
    console.log(`[Timeweb mail] sent: ${input.notificationId}`);
    return { sent: true as const };
  } catch (error) {
    console.error(`[Timeweb mail] failed (${input.notificationId}): ${error instanceof Error ? error.message : "unknown error"}`);
    return { sent: false as const };
  }
}

/**
 * Посетитель не должен ждать почтовый сервер: ждём письма не дольше нескольких секунд,
 * дальше отправка продолжается в фоне, а её итог попадает в журнал сервера.
 */
export async function settleWithin(work: Promise<unknown>, ms = 4000) {
  const guarded = work.catch((error: unknown) => {
    console.error(`[Timeweb mail] background send failed: ${error instanceof Error ? error.message : "unknown error"}`);
  });
  await Promise.race([guarded, new Promise((resolve) => setTimeout(resolve, ms))]);
}
