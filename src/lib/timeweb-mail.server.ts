import nodemailer from "nodemailer";

const mailbox = "info@prosetskaya.ru";

type TimewebNotification = {
  subject: string;
  text: string;
  notificationId: string;
  replyTo?: string;
};

export function buildTimewebMessage({ subject, text, notificationId, replyTo }: TimewebNotification) {
  return {
    from: `"Мастерская Юлии Просецкой" <${mailbox}>`,
    to: mailbox,
    subject,
    text,
    messageId: `<${notificationId}@prosetskaya.ru>`,
    ...(replyTo ? { replyTo } : {}),
  };
}

export async function sendTimewebNotification(input: TimewebNotification) {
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
    console.log(`[Timeweb mail] notification sent: ${input.notificationId}`);
    return { sent: true as const };
  } catch (error) {
    console.error(`[Timeweb mail] notification failed: ${error instanceof Error ? error.message : "unknown error"}`);
    return { sent: false as const };
  }
}
